/**
 * All money logic lives here. Every function runs in one DB transaction and locks the
 * user's row first, so two taps (or two devices) can never spend the same coins twice.
 */
import { COIN_PACKS, ECONOMY, bundlePrice, episodeId } from '@drama/shared';
import { HTTPException } from 'hono/http-exception';
import { sql, type Tx } from './db.js';

export class MoneyError extends HTTPException {
  constructor(public code: 'INSUFFICIENT_COINS' | 'AD_LIMIT' | 'ALREADY_CLAIMED' | 'NOT_FOUND' | 'BAD_REQUEST', status: 400 | 402 | 404 | 409 | 429 = 400) {
    super(status, { message: code });
  }
}

/** Calendar day in India (check-in and the 10-ads-a-day cap reset at IST midnight). */
const IST_TODAY = sql`(now() at time zone 'Asia/Kolkata')::date`;

async function lockUser(tx: Tx, userId: string) {
  const [u] = await tx`select id from users where id = ${userId} and deleted_at is null for update`;
  if (!u) throw new MoneyError('NOT_FOUND', 404);
}

async function balanceOf(tx: Tx, userId: string) {
  const [r] = await tx<{ b: number }[]>`select coalesce(sum(delta), 0)::int as b from coin_ledger where user_id = ${userId}`;
  return r.b;
}

async function isVip(tx: Tx | typeof sql, userId: string) {
  const [r] = await tx`select 1 from subscriptions where user_id = ${userId} and revoked_at is null and expires_at > now() limit 1`;
  return !!r;
}

export async function getWallet(userId: string) {
  const [[bal], unlocked, [vip], [ads], checkins, tasks, following, progress] = await Promise.all([
    sql<{ balance: number }[]>`select coalesce(sum(delta), 0)::int as balance from coin_ledger where user_id = ${userId}`,
    sql<{ episode_id: string }[]>`select episode_id from unlocks where user_id = ${userId}`,
    sql<{ plan: string; expires_at: Date }[]>`select plan, expires_at from subscriptions where user_id = ${userId} and revoked_at is null and expires_at > now() order by expires_at desc limit 1`,
    sql<{ n: number }[]>`select count(*)::int as n from ad_rewards where user_id = ${userId} and (created_at at time zone 'Asia/Kolkata')::date = ${IST_TODAY}`,
    sql<{ day: string; streak: number }[]>`select day::text, streak from checkins where user_id = ${userId} order by day desc limit 1`,
    sql<{ task: string }[]>`select task from tasks_done where user_id = ${userId}`,
    sql<{ series_id: string }[]>`select series_id from follows where user_id = ${userId}`,
    sql<{ series_id: string; episode: number; position_sec: number; updated_at: Date }[]>`select series_id, episode, position_sec, updated_at from progress where user_id = ${userId}`,
  ]);
  const [{ today }] = await sql<{ today: string }[]>`select ${IST_TODAY}::text as today`;
  const [welcome] = await sql`select 1 from coin_ledger where user_id = ${userId} and reason = 'welcome' limit 1`;
  return {
    balance: bal.balance,
    vipPlan: vip?.plan ?? null,
    vipRenewsAt: vip?.expires_at?.toISOString() ?? null,
    unlocked: unlocked.map((r) => r.episode_id),
    adsToday: ads.n,
    adsPerDay: ECONOMY.adsPerDay,
    lastCheckIn: checkins[0]?.day ?? null,
    checkInStreak: checkins[0]?.streak ?? 0,
    today,
    tasks: { welcome: !!welcome, notifications: tasks.some((t) => t.task === 'notifications'), follow: tasks.some((t) => t.task === 'follow') },
    following: following.map((f) => f.series_id),
    progress: Object.fromEntries(progress.map((p) => [p.series_id, { episode: p.episode, positionSec: p.position_sec, updatedAt: p.updated_at.toISOString() }])),
  };
}

export async function grantWelcome(tx: Tx, userId: string) {
  // Unique (reason, ref) makes a second welcome impossible even under races.
  await tx`insert into coin_ledger (user_id, delta, reason, ref) values (${userId}, ${ECONOMY.welcomeBonus}, 'welcome', ${userId})
           on conflict (reason, ref) where reason in ('purchase', 'welcome', 'refund') do nothing`;
}

async function seriesFor(tx: Tx, seriesId: string) {
  const [s] = await tx<{ id: string; free_episodes: number; coin_price: number; episode_count: number }[]>`
    select s.id, s.free_episodes, s.coin_price, (select count(*)::int from episodes e where e.series_id = s.id) as episode_count
    from series s where s.id = ${seriesId} and (s.status = 'live' or (s.status = 'scheduled' and s.publish_at <= now()))`;
  if (!s) throw new MoneyError('NOT_FOUND', 404);
  return s;
}

const asShared = (s: { id: string; free_episodes: number; coin_price: number }) =>
  ({ id: s.id, coinPrice: s.coin_price, freeEpisodes: s.free_episodes }) as Parameters<typeof bundlePrice>[0];

export async function canWatch(userId: string | null, seriesId: string, n: number) {
  const [s] = await sql<{ free_episodes: number }[]>`select free_episodes from series where id = ${seriesId}`;
  if (!s) return false;
  if (n <= s.free_episodes) return true;
  if (!userId) return false;
  if (await isVip(sql, userId)) return true;
  const [u] = await sql`select 1 from unlocks where user_id = ${userId} and episode_id = ${episodeId(seriesId, n)}`;
  return !!u;
}

/** Unlock one episode with coins. Idempotent: unlocking an owned episode costs nothing. */
export async function unlockEpisode(userId: string, seriesId: string, n: number) {
  return sql.begin(async (tx) => {
    await lockUser(tx, userId);
    const s = await seriesFor(tx, seriesId);
    if (n < 1 || n > s.episode_count) throw new MoneyError('BAD_REQUEST');
    const id = episodeId(seriesId, n);
    if (n <= s.free_episodes) return { unlocked: [id], charged: 0 };
    const [owned] = await tx`select 1 from unlocks where user_id = ${userId} and episode_id = ${id}`;
    if (owned) return { unlocked: [id], charged: 0 };
    if ((await balanceOf(tx, userId)) < s.coin_price) throw new MoneyError('INSUFFICIENT_COINS', 402);
    await tx`insert into unlocks (user_id, episode_id, source) values (${userId}, ${id}, 'coins')`;
    await tx`insert into coin_ledger (user_id, delta, reason, ref) values (${userId}, ${-s.coin_price}, 'unlock', ${id})`;
    return { unlocked: [id], charged: s.coin_price };
  });
}

/** "Next 10" at 10% off. Charges only for the locked, not-yet-owned episodes in the range. */
export async function unlockBundle(userId: string, seriesId: string, from: number) {
  return sql.begin(async (tx) => {
    await lockUser(tx, userId);
    const s = await seriesFor(tx, seriesId);
    const numbers = Array.from({ length: ECONOMY.bundleSize }, (_, i) => from + i).filter((k) => k > s.free_episodes && k <= s.episode_count);
    const ids = numbers.map((k) => episodeId(seriesId, k));
    const owned = new Set((await tx<{ episode_id: string }[]>`select episode_id from unlocks where user_id = ${userId} and episode_id in ${tx(ids.length ? ids : [''])}`).map((r) => r.episode_id));
    const toBuy = ids.filter((id) => !owned.has(id));
    if (!toBuy.length) return { unlocked: ids, charged: 0 };
    // Full bundle price for a full 10; otherwise the same 10% discount per remaining episode.
    const price = toBuy.length === ECONOMY.bundleSize ? bundlePrice(asShared(s)) : Math.round(toBuy.length * s.coin_price * (1 - ECONOMY.bundleDiscount));
    if ((await balanceOf(tx, userId)) < price) throw new MoneyError('INSUFFICIENT_COINS', 402);
    await tx`insert into unlocks ${tx(toBuy.map((episode_id) => ({ user_id: userId, episode_id, source: 'bundle' })))}`;
    await tx`insert into coin_ledger (user_id, delta, reason, ref) values (${userId}, ${-price}, 'unlock_bundle', ${toBuy.join(',')})`;
    return { unlocked: ids, charged: price };
  });
}

export async function checkIn(userId: string) {
  return sql.begin(async (tx) => {
    await lockUser(tx, userId);
    const [last] = await tx<{ day: string; streak: number; is_today: boolean; is_yesterday: boolean }[]>`
      select day::text, streak, day = ${IST_TODAY} as is_today, day = ${IST_TODAY} - 1 as is_yesterday
      from checkins where user_id = ${userId} order by day desc limit 1`;
    if (last?.is_today) throw new MoneyError('ALREADY_CLAIMED', 409);
    const streak = last?.is_yesterday ? (last.streak % 7) + 1 : 1;
    const reward = ECONOMY.checkInRewards[streak - 1];
    await tx`insert into checkins (user_id, day, streak) values (${userId}, ${IST_TODAY}, ${streak})`;
    await tx`insert into coin_ledger (user_id, delta, reason, ref) values (${userId}, ${reward}, 'checkin', ${'day' + streak})`;
    return { streak, reward };
  });
}

export async function claimTask(userId: string, task: 'notifications' | 'follow') {
  return sql.begin(async (tx) => {
    await lockUser(tx, userId);
    if (task === 'follow') {
      const [f] = await tx`select 1 from follows where user_id = ${userId} limit 1`;
      if (!f) throw new MoneyError('BAD_REQUEST');
    }
    const [r] = await tx`insert into tasks_done (user_id, task) values (${userId}, ${task}) on conflict do nothing returning task`;
    if (!r) throw new MoneyError('ALREADY_CLAIMED', 409);
    const reward = task === 'notifications' ? ECONOMY.notificationsReward : ECONOMY.followReward;
    await tx`insert into coin_ledger (user_id, delta, reason, ref) values (${userId}, ${reward}, 'task', ${task})`;
    return { reward };
  });
}

/**
 * Rewarded ad. Called ONLY from the ad network's signed server-to-server callback
 * (see routes: /webhooks/ads). `callbackId` is the network's transaction id, so a replayed
 * callback is ignored. With an episode it unlocks that episode, otherwise it gives coins.
 */
export async function rewardAd(userId: string, callbackId: string, ep?: { seriesId: string; n: number }) {
  return sql.begin(async (tx) => {
    await lockUser(tx, userId);
    const [seen] = await tx`select 1 from ad_rewards where callback_id = ${callbackId}`;
    if (seen) return { duplicate: true };
    const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from ad_rewards where user_id = ${userId} and (created_at at time zone 'Asia/Kolkata')::date = ${IST_TODAY}`;
    if (n >= ECONOMY.adsPerDay) throw new MoneyError('AD_LIMIT', 429);
    const epId = ep ? episodeId(ep.seriesId, ep.n) : null;
    await tx`insert into ad_rewards (callback_id, user_id, episode_id) values (${callbackId}, ${userId}, ${epId})`;
    if (epId) await tx`insert into unlocks (user_id, episode_id, source) values (${userId}, ${epId}, 'ad') on conflict do nothing`;
    else await tx`insert into coin_ledger (user_id, delta, reason, ref) values (${userId}, ${ECONOMY.adReward}, 'ad', ${callbackId})`;
    return { duplicate: false, unlocked: epId };
  });
}

/** Store/Stripe purchase credit. `txnId` is unique, so webhook retries never double-credit. */
export async function creditPurchase(userId: string, packId: string, txnId: string, actor: string) {
  const pack = COIN_PACKS.find((p) => p.id === packId);
  if (!pack) throw new MoneyError('NOT_FOUND', 404);
  return sql.begin(async (tx) => {
    await lockUser(tx, userId);
    const [r] = await tx`insert into coin_ledger (user_id, delta, reason, ref, actor) values (${userId}, ${pack.coins}, 'purchase', ${txnId}, ${actor})
                         on conflict (reason, ref) where reason in ('purchase', 'welcome', 'refund') do nothing returning id`;
    return { credited: r ? pack.coins : 0, duplicate: !r };
  });
}

export async function startVip(userId: string, plan: 'vip_weekly' | 'vip_monthly', store: 'apple' | 'google' | 'stripe' | 'admin', txnId: string) {
  const days = plan === 'vip_weekly' ? 7 : 30;
  const [r] = await sql`insert into subscriptions (user_id, plan, store, store_txn_id, expires_at)
                        values (${userId}, ${plan}, ${store}, ${txnId}, now() + ${days + ' days'}::interval)
                        on conflict (store_txn_id) do nothing returning id`;
  return { duplicate: !r };
}

/** Admin grant/remove: always a new ledger line with the admin's name and a reason. */
export async function adminAdjust(adminEmail: string, userId: string, delta: number, reason: string) {
  return sql.begin(async (tx) => {
    await lockUser(tx, userId);
    if (delta < 0 && (await balanceOf(tx, userId)) + delta < 0) throw new MoneyError('INSUFFICIENT_COINS', 402);
    await tx`insert into coin_ledger (user_id, delta, reason, actor, note) values (${userId}, ${delta}, ${delta > 0 ? 'admin_grant' : 'admin_remove'}, ${'admin:' + adminEmail}, ${reason})`;
    await tx`insert into admin_audit (actor, action, target, detail) values (${adminEmail}, ${delta > 0 ? 'grant_coins' : 'remove_coins'}, ${userId}, ${tx.json({ delta, reason })})`;
    return { balance: await balanceOf(tx, userId) };
  });
}
