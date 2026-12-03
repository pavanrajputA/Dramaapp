-- Initial schema. Money rules from the brief are enforced here, in the database:
--   * coin_ledger is append-only (UPDATE/DELETE blocked by trigger); balance = SUM(delta)
--   * one unlock per user + episode (unique)
--   * one ledger credit per store transaction id (unique)
--   * one reward per ad-network callback id (unique)

create extension if not exists pgcrypto;

-- ---------- Users ----------
create table users (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null default 'guest' check (kind in ('guest', 'member')),
  name         text,
  phone        text unique,
  apple_sub    text unique,
  google_sub   text unique,
  lang         text not null default 'en' check (lang in ('en', 'hi')),
  merged_into  uuid references users(id),
  deleted_at   timestamptz,
  created_at   timestamptz not null default now()
);

create table otp_codes (
  phone       text primary key,
  code_hash   text not null,
  attempts    int not null default 0,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);

-- ---------- Catalog ----------
create table series (
  id              text primary key,
  title_en        text not null,
  title_hi        text not null,
  hook_en         text not null default '',
  hook_hi         text not null default '',
  genres          text[] not null default '{}',
  free_episodes   int not null default 10 check (free_episodes >= 0),
  coin_price      int not null default 60 check (coin_price >= 0),
  poster_color    text not null default '#4A1C34',
  poster_url      text,
  trailer_url     text,
  status          text not null default 'draft' check (status in ('draft', 'scheduled', 'live')),
  publish_at      timestamptz,
  featured        boolean not null default false,
  is_new          boolean not null default false,
  trending_rank   int,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table episodes (
  id            text primary key,              -- "<series>-ep<n>"
  series_id     text not null references series(id) on delete cascade,
  number        int not null check (number > 0),
  title_en      text not null default '',
  title_hi      text not null default '',
  duration_sec  int not null default 60,
  mux_asset_id  text,
  mux_playback_id text,
  mux_status    text not null default 'waiting' check (mux_status in ('waiting', 'uploading', 'transcoding', 'ready', 'failed')),
  video_url     text,                           -- demo/dev only; production uses signed Mux URLs
  unique (series_id, number)
);

-- ---------- Wallet ----------
create table coin_ledger (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references users(id),
  delta       int not null check (delta <> 0),
  reason      text not null check (reason in ('welcome', 'checkin', 'ad', 'task', 'purchase', 'refund', 'unlock', 'unlock_bundle', 'admin_grant', 'admin_remove', 'merge')),
  ref         text,
  actor       text not null default 'app',      -- 'app', 'store:google', 'store:apple', 'stripe', 'ads', 'admin:<email>'
  note        text,
  created_at  timestamptz not null default now()
);
create index coin_ledger_user_idx on coin_ledger (user_id, created_at desc);
-- A store/Stripe transaction or welcome bonus can be credited only once.
create unique index coin_ledger_once_idx on coin_ledger (reason, ref) where reason in ('purchase', 'welcome', 'refund');

create function coin_ledger_append_only() returns trigger language plpgsql as $$
begin
  raise exception 'coin_ledger is append-only (% blocked)', tg_op;
end $$;
create trigger coin_ledger_no_update before update or delete on coin_ledger
  for each row execute function coin_ledger_append_only();

create table unlocks (
  user_id     uuid not null references users(id),
  episode_id  text not null references episodes(id),
  source      text not null check (source in ('coins', 'bundle', 'ad', 'admin')),
  created_at  timestamptz not null default now(),
  primary key (user_id, episode_id)
);

create table subscriptions (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references users(id),
  plan            text not null check (plan in ('vip_weekly', 'vip_monthly')),
  store           text not null check (store in ('apple', 'google', 'stripe', 'admin')),
  store_txn_id    text not null unique,
  expires_at      timestamptz not null,
  revoked_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index subscriptions_user_idx on subscriptions (user_id, expires_at desc);

create table ad_rewards (
  callback_id  text primary key,               -- ad network's transaction id (signed S2S callback)
  user_id      uuid not null references users(id),
  episode_id   text references episodes(id),
  created_at   timestamptz not null default now()
);
create index ad_rewards_user_day_idx on ad_rewards (user_id, created_at);

create table checkins (
  user_id   uuid not null references users(id),
  day       date not null,
  streak    int not null,
  primary key (user_id, day)
);

create table tasks_done (
  user_id   uuid not null references users(id),
  task      text not null check (task in ('notifications', 'follow')),
  created_at timestamptz not null default now(),
  primary key (user_id, task)
);

create table follows (
  user_id    uuid not null references users(id),
  series_id  text not null references series(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, series_id)
);

create table progress (
  user_id       uuid not null references users(id),
  series_id     text not null references series(id) on delete cascade,
  episode       int not null,
  position_sec  int not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (user_id, series_id)
);

-- ---------- Admin ----------
create table admin_audit (
  id          bigint generated always as identity primary key,
  actor       text not null,
  action      text not null,
  target      text,
  detail      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

-- Balance is always derived from the ledger.
create view wallet_balances as
  select u.id as user_id, coalesce(sum(l.delta), 0)::int as balance
  from users u left join coin_ledger l on l.user_id = u.id
  group by u.id;
