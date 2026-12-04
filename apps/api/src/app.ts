import { randomInt, randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { checkAdminPassword, hashOtp, optionalUser, requireAdmin, requireUser, signToken, type AppEnv } from './auth.js';
import { sql, type Tx } from './db.js';
import { DiskFull, MAX_UPLOAD_BYTES, UploadTooLarge, mediaRoutes, publicBaseUrl, removeStoredFile, storageSpace, storeEpisodeVideo } from './media.js';
import * as wallet from './wallet.js';

export const app = new Hono<AppEnv>();

const origins = (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
app.use('/v1/*', cors({ origin: origins.length ? origins : '*', allowHeaders: ['Authorization', 'Content-Type'], allowMethods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }));

// Uploaded episode videos (see media.ts).
app.route('/media', mediaRoutes);

app.onError((err, c) => {
  if (err instanceof wallet.MoneyError) return c.json({ error: err.code }, err.status);
  if (err instanceof UploadTooLarge) return c.json({ error: 'TOO_LARGE' }, 413);
  if (err instanceof DiskFull) return c.json({ error: 'DISK_FULL' }, 507);
  if (err instanceof z.ZodError) return c.json({ error: 'BAD_REQUEST', issues: err.issues }, 400);
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: 'SERVER_ERROR' }, 500);
});

const body = async <T extends z.ZodType>(c: { req: { json: () => Promise<unknown> } }, schema: T): Promise<z.infer<T>> =>
  schema.parse(await c.req.json().catch(() => ({})));

app.get('/health', async (c) => {
  await sql`select 1`;
  return c.json({ ok: true });
});

// ---------------- Auth ----------------

/** First launch: create a guest, grant the welcome bonus once, return a token. No sign-up. */
app.post('/v1/auth/guest', async (c) => {
  const { lang } = await body(c, z.object({ lang: z.enum(['en', 'hi']).optional() }));
  const id = await sql.begin(async (tx) => {
    const [u] = await tx<{ id: string }[]>`insert into users (lang) values (${lang ?? 'en'}) returning id`;
    await wallet.grantWelcome(tx, u.id);
    return u.id;
  });
  return c.json({ token: await signToken({ sub: id, role: 'user' }), userId: id });
});

const Phone = z.string().regex(/^\+91\d{10}$/, 'Use +91 and 10 digits');

app.post('/v1/auth/otp/send', async (c) => {
  const { phone } = await body(c, z.object({ phone: Phone }));
  // Dev/demo: a fixed code from env. Production: random code sent by the SMS provider (MSG91/Twilio, DLT template).
  const code = process.env.OTP_DEV_CODE ?? String(randomInt(0, 1_000_000)).padStart(6, '0');
  await sql`insert into otp_codes (phone, code_hash, expires_at) values (${phone}, ${hashOtp(phone, code)}, now() + interval '10 minutes')
            on conflict (phone) do update set code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at, created_at = now()`;
  if (!process.env.OTP_DEV_CODE) {
    // TODO(sms): send `code` via the SMS provider. Until then OTP only works with OTP_DEV_CODE set.
    console.warn('OTP generated but no SMS provider configured');
  }
  return c.json({ sent: true });
});

/** Verify OTP. If a guest token is sent, the guest's coins/unlocks/progress move to the account. */
app.post('/v1/auth/otp/verify', optionalUser, async (c) => {
  const { phone, code } = await body(c, z.object({ phone: Phone, code: z.string().regex(/^\d{6}$/) }));
  const guestId = c.get('optionalUserId');
  const userId = await sql.begin(async (tx) => {
    const [otp] = await tx<{ code_hash: string; attempts: number; valid: boolean }[]>`
      select code_hash, attempts, expires_at > now() as valid from otp_codes where phone = ${phone} for update`;
    if (!otp || !otp.valid || otp.attempts >= 5) throw new HTTPException(400, { message: 'BAD_OTP' });
    if (otp.code_hash !== hashOtp(phone, code)) {
      await tx`update otp_codes set attempts = attempts + 1 where phone = ${phone}`;
      throw new HTTPException(400, { message: 'BAD_OTP' });
    }
    await tx`delete from otp_codes where phone = ${phone}`;
    const [member] = await tx<{ id: string }[]>`select id from users where phone = ${phone} and deleted_at is null`;
    if (!member) {
      if (guestId) {
        await tx`update users set kind = 'member', phone = ${phone} where id = ${guestId}`;
        return guestId;
      }
      const [u] = await tx<{ id: string }[]>`insert into users (kind, phone) values ('member', ${phone}) returning id`;
      await wallet.grantWelcome(tx, u.id);
      return u.id;
    }
    if (guestId && guestId !== member.id) await mergeGuest(tx, guestId, member.id);
    return member.id;
  });
  return c.json({ token: await signToken({ sub: userId, role: 'user' }), userId });
});

/** Guest → account merge: move coins (as ledger lines), unlocks, follows and progress. */
async function mergeGuest(tx: Tx, guestId: string, memberId: string) {
  const [{ b, welcome }] = await tx<{ b: number; welcome: number }[]>`
    select coalesce(sum(delta), 0)::int as b, coalesce(sum(delta) filter (where reason = 'welcome'), 0)::int as welcome
    from coin_ledger where user_id = ${guestId}`;
  // The account already had its welcome bonus: the guest's one is not carried over, otherwise
  // "sign out → new guest → sign in" would mint 50 coins every time. Purchased/earned coins move.
  const carry = Math.max(0, b - welcome);
  if (b !== 0) await tx`insert into coin_ledger (user_id, delta, reason, ref) values (${guestId}, ${-b}, 'merge', ${memberId})`;
  if (carry > 0) await tx`insert into coin_ledger (user_id, delta, reason, ref) values (${memberId}, ${carry}, 'merge', ${guestId})`;
  await tx`insert into unlocks (user_id, episode_id, source, created_at) select ${memberId}, episode_id, source, created_at from unlocks where user_id = ${guestId} on conflict do nothing`;
  await tx`insert into follows (user_id, series_id) select ${memberId}, series_id from follows where user_id = ${guestId} on conflict do nothing`;
  await tx`insert into progress (user_id, series_id, episode, position_sec, updated_at)
           select ${memberId}, series_id, episode, position_sec, updated_at from progress where user_id = ${guestId}
           on conflict (user_id, series_id) do update set episode = excluded.episode, position_sec = excluded.position_sec, updated_at = excluded.updated_at
           where progress.updated_at < excluded.updated_at`;
  await tx`update users set merged_into = ${memberId}, deleted_at = now() where id = ${guestId}`;
}

// ---------------- Catalog ----------------

type SeriesRow = {
  id: string; title_en: string; title_hi: string; hook_en: string; hook_hi: string; genres: string[]; free_episodes: number;
  coin_price: number; poster_color: string; poster_url: string | null; trailer_url: string | null; featured: boolean; is_new: boolean;
  trending_rank: number | null; episode_count: number;
};
const toSeries = (s: SeriesRow) => ({
  id: s.id, title: { en: s.title_en, hi: s.title_hi }, hook: { en: s.hook_en, hi: s.hook_hi }, genres: s.genres,
  freeEpisodes: s.free_episodes, coinPrice: s.coin_price, posterColor: s.poster_color, posterUrl: s.poster_url,
  trailerUrl: s.trailer_url, featured: s.featured, isNew: s.is_new, trendingRank: s.trending_rank, episodeCount: s.episode_count,
});
const SERIES_COLS = sql`s.*, (select count(*)::int from episodes e where e.series_id = s.id) as episode_count`;

app.get('/v1/catalog', async (c) => {
  const rows = await sql<SeriesRow[]>`select ${SERIES_COLS} from series s where (s.status = 'live' or (s.status = 'scheduled' and s.publish_at <= now())) order by s.featured desc, s.trending_rank nulls last, s.created_at`;
  return c.json({ series: rows.map(toSeries) });
});

/** Series + episodes. `videoUrl` is only returned for episodes this viewer may watch. */
app.get('/v1/series/:id', optionalUser, async (c) => {
  const [s] = await sql<SeriesRow[]>`select ${SERIES_COLS} from series s where s.id = ${c.req.param('id')} and (s.status = 'live' or (s.status = 'scheduled' and s.publish_at <= now()))`;
  if (!s) return c.json({ error: 'NOT_FOUND' }, 404);
  const userId = c.get('optionalUserId');
  const eps = await sql<{ id: string; number: number; title_en: string; title_hi: string; duration_sec: number; video_url: string | null }[]>`
    select id, number, title_en, title_hi, duration_sec, video_url from episodes where series_id = ${s.id} order by number`;
  const [vip] = userId ? await sql`select 1 from subscriptions where user_id = ${userId} and revoked_at is null and expires_at > now() limit 1` : [];
  const owned = new Set(userId ? (await sql<{ episode_id: string }[]>`select episode_id from unlocks where user_id = ${userId}`).map((r) => r.episode_id) : []);
  // TODO(mux): replace video_url with a signed, short-lived Mux playback URL.
  return c.json({
    series: toSeries(s),
    episodes: eps.map((e) => {
      const open = e.number <= s.free_episodes || !!vip || owned.has(e.id);
      return { id: e.id, number: e.number, title: { en: e.title_en, hi: e.title_hi }, durationSec: e.duration_sec, locked: !open, videoUrl: open ? e.video_url : null };
    }),
  });
});

// ---------------- Me / wallet ----------------

const me = new Hono<AppEnv>().use(requireUser);

me.get('/', async (c) => {
  const [u] = await sql<{ id: string; kind: string; name: string | null; phone: string | null; lang: string }[]>`
    select id, kind, name, phone, lang from users where id = ${c.get('userId')} and deleted_at is null`;
  if (!u) return c.json({ error: 'NOT_FOUND' }, 404);
  return c.json({ user: u, wallet: await wallet.getWallet(u.id) });
});

me.patch('/', async (c) => {
  const b = await body(c, z.object({ lang: z.enum(['en', 'hi']).optional(), name: z.string().max(60).optional() }));
  await sql`update users set lang = coalesce(${b.lang ?? null}, lang), name = coalesce(${b.name ?? null}, name) where id = ${c.get('userId')}`;
  return c.json({ ok: true });
});

/** Account deletion (store requirement). Ledger lines stay (append-only); personal data is removed. */
me.delete('/', async (c) => {
  await sql`update users set deleted_at = now(), phone = null, name = null, apple_sub = null, google_sub = null where id = ${c.get('userId')}`;
  return c.json({ ok: true });
});

const EpisodeRef = z.object({ seriesId: z.string().min(1), episode: z.number().int().positive() });

me.post('/unlock', async (c) => {
  const b = await body(c, EpisodeRef);
  return c.json(await wallet.unlockEpisode(c.get('userId'), b.seriesId, b.episode));
});

me.post('/unlock/bundle', async (c) => {
  const b = await body(c, z.object({ seriesId: z.string().min(1), from: z.number().int().positive() }));
  return c.json(await wallet.unlockBundle(c.get('userId'), b.seriesId, b.from));
});

me.post('/checkin', async (c) => c.json(await wallet.checkIn(c.get('userId'))));

me.post('/tasks/:task', async (c) => {
  const task = z.enum(['notifications', 'follow']).parse(c.req.param('task'));
  return c.json(await wallet.claimTask(c.get('userId'), task));
});

me.post('/follow/:seriesId', async (c) => {
  const userId = c.get('userId'), seriesId = c.req.param('seriesId');
  const [del] = await sql`delete from follows where user_id = ${userId} and series_id = ${seriesId} returning 1`;
  if (!del) await sql`insert into follows (user_id, series_id) values (${userId}, ${seriesId}) on conflict do nothing`;
  return c.json({ following: !del });
});

me.put('/progress', async (c) => {
  const b = await body(c, EpisodeRef.extend({ positionSec: z.number().int().min(0) }));
  await sql`insert into progress (user_id, series_id, episode, position_sec) values (${c.get('userId')}, ${b.seriesId}, ${b.episode}, ${b.positionSec})
            on conflict (user_id, series_id) do update set episode = excluded.episode, position_sec = excluded.position_sec, updated_at = now()`;
  return c.json({ ok: true });
});

// Demo-only helpers until RevenueCat / Stripe / the ad network are connected. Off unless enabled by env.
me.post('/dev/purchase', async (c) => {
  if (process.env.ALLOW_DEV_PURCHASES !== '1') return c.json({ error: 'DISABLED' }, 403);
  const b = await body(c, z.union([z.object({ packId: z.string() }), z.object({ plan: z.enum(['vip_weekly', 'vip_monthly']) })]));
  const txn = `dev_${randomUUID()}`;
  if ('packId' in b) return c.json(await wallet.creditPurchase(c.get('userId'), b.packId, txn, 'dev'));
  return c.json(await wallet.startVip(c.get('userId'), b.plan, 'admin', txn));
});

me.post('/dev/ad', async (c) => {
  if (process.env.ALLOW_DEV_ADS !== '1') return c.json({ error: 'DISABLED' }, 403);
  const b = await body(c, EpisodeRef.partial());
  const ep = b.seriesId && b.episode ? { seriesId: b.seriesId, n: b.episode } : undefined;
  return c.json(await wallet.rewardAd(c.get('userId'), `dev_${randomUUID()}`, ep));
});

app.route('/v1/me', me);

// ---------------- Admin ----------------

app.post('/v1/admin/login', async (c) => {
  const { email, password } = await body(c, z.object({ email: z.string().email(), password: z.string().min(1) }));
  if (!checkAdminPassword(email, password)) return c.json({ error: 'BAD_LOGIN' }, 401);
  await sql`insert into admin_audit (actor, action) values (${email}, 'login')`;
  return c.json({ token: await signToken({ sub: email, role: 'admin' }) });
});

const admin = new Hono<AppEnv>().use(requireAdmin);

admin.get('/series', async (c) => {
  const rows = await sql`select s.*, (select count(*)::int from episodes e where e.series_id = s.id) as episode_count,
                                (select count(*)::int from episodes e where e.series_id = s.id and e.mux_status = 'ready') as ready_count
                         from series s order by s.created_at`;
  return c.json({ series: rows });
});

const SeriesPatch = z.object({
  title_en: z.string().min(1), title_hi: z.string().min(1), hook_en: z.string(), hook_hi: z.string(),
  genres: z.array(z.enum(['family', 'romance', 'revenge', 'wedding', 'drama'])),
  free_episodes: z.number().int().min(0), coin_price: z.number().int().min(0),
  status: z.enum(['draft', 'scheduled', 'live']), publish_at: z.string().datetime().nullable(), featured: z.boolean(),
  poster_color: z.string().regex(/^#[0-9a-fA-F]{6}$/), is_new: z.boolean(),
}).partial();

admin.get('/series/:id', async (c) => {
  const [s] = await sql`select s.*, (select count(*)::int from episodes e where e.series_id = s.id) as episode_count from series s where s.id = ${c.req.param('id')}`;
  if (!s) return c.json({ error: 'NOT_FOUND' }, 404);
  const episodes = await sql`select id, number, title_en, title_hi, duration_sec, mux_status, mux_asset_id, video_url from episodes where series_id = ${s.id} order by number`;
  return c.json({ series: s, episodes });
});

const slug = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

admin.post('/series', async (c) => {
  const b = await body(c, SeriesPatch.required({ title_en: true, title_hi: true }));
  const base = slug(b.title_en) || 'series';
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from series where id = ${base} or id like ${base + '-%'}`;
  const id = n ? `${base}-${n + 1}` : base;
  const row = { id, status: 'draft', ...b };
  const [created] = await sql`insert into series ${sql(row)} returning *`;
  await sql`insert into admin_audit (actor, action, target, detail) values (${c.get('adminEmail')}, 'create_series', ${id}, ${sql.json(b)})`;
  return c.json({ series: created }, 201);
});

admin.put('/series/:id', async (c) => {
  const patch = await body(c, SeriesPatch);
  const id = c.req.param('id');
  const keys = Object.keys(patch) as (keyof typeof patch)[];
  if (!keys.length) return c.json({ error: 'BAD_REQUEST' }, 400);
  const [row] = await sql`update series set ${sql(patch, keys)}, updated_at = now() where id = ${id} returning *`;
  if (!row) return c.json({ error: 'NOT_FOUND' }, 404);
  await sql`insert into admin_audit (actor, action, target, detail) values (${c.get('adminEmail')}, 'update_series', ${id}, ${sql.json(patch)})`;
  return c.json({ series: row });
});

// ---------- Episode videos ----------

const EpisodeParams = z.object({ id: z.string().min(1).max(100), n: z.coerce.number().int().min(1).max(500) });

/** Upload (or replace) one episode's video. Body = the raw video file, streamed to disk. */
admin.put('/series/:id/episodes/:n/video', async (c) => {
  const { id, n } = EpisodeParams.parse(c.req.param());
  const q = z.object({
    duration: z.coerce.number().int().min(0).max(36_000).optional(),
    title_en: z.string().max(120).optional(),
    title_hi: z.string().max(120).optional(),
  }).parse(c.req.query());
  const type = c.req.header('content-type') ?? '';
  if (!type.startsWith('video/')) return c.json({ error: 'NOT_A_VIDEO' }, 415);
  const len = Number(c.req.header('content-length') ?? 0);
  if (len > MAX_UPLOAD_BYTES) return c.json({ error: 'TOO_LARGE' }, 413);
  const [s] = await sql`select id from series where id = ${id}`;
  if (!s) return c.json({ error: 'NOT_FOUND' }, 404);
  if (!c.req.raw.body) return c.json({ error: 'EMPTY' }, 400);

  let stored;
  try {
    stored = await storeEpisodeVideo(c.req.raw.body, id, n, type);
  } catch (e) {
    if (e instanceof UploadTooLarge) return c.json({ error: 'TOO_LARGE' }, 413);
    if (e instanceof DiskFull) return c.json({ error: 'DISK_FULL' }, 507);
    if (e instanceof Error && e.message === 'EMPTY') return c.json({ error: 'EMPTY' }, 400);
    throw e;
  }
  const videoUrl = `${publicBaseUrl(c)}/media/${stored.rel}`;
  const epId = `${id}-ep${n}`;
  const [old] = await sql<{ video_url: string | null }[]>`select video_url from episodes where id = ${epId}`;
  const [ep] = await sql`
    insert into episodes (id, series_id, number, title_en, title_hi, duration_sec, mux_status, video_url)
    values (${epId}, ${id}, ${n}, ${q.title_en || `Episode ${n}`}, ${q.title_hi || `एपिसोड ${n}`}, ${q.duration ?? 60}, 'ready', ${videoUrl})
    on conflict (id) do update set
      video_url = excluded.video_url, mux_status = 'ready',
      duration_sec = coalesce(${q.duration ?? null}::int, episodes.duration_sec),
      title_en = coalesce(nullif(${q.title_en ?? ''}, ''), episodes.title_en),
      title_hi = coalesce(nullif(${q.title_hi ?? ''}, ''), episodes.title_hi)
    returning id, number, title_en, title_hi, duration_sec, mux_status, mux_asset_id, video_url`;
  if (old?.video_url && old.video_url !== videoUrl) await removeStoredFile(old.video_url);
  await sql`insert into admin_audit (actor, action, target, detail) values (${c.get('adminEmail')}, 'upload_episode', ${epId}, ${sql.json({ bytes: stored.bytes, replaced: !!old })})`;
  return c.json({ episode: ep }, old ? 200 : 201);
});

/** Remove an episode (and its stored file). Refused once anyone has unlocked it. */
admin.delete('/series/:id/episodes/:n', async (c) => {
  const { id, n } = EpisodeParams.parse(c.req.param());
  const epId = `${id}-ep${n}`;
  const [unlocked] = await sql`select 1 from unlocks where episode_id = ${epId} limit 1`;
  if (unlocked) return c.json({ error: 'HAS_UNLOCKS' }, 409);
  const [ad] = await sql`select 1 from ad_rewards where episode_id = ${epId} limit 1`;
  if (ad) return c.json({ error: 'HAS_UNLOCKS' }, 409);
  const [del] = await sql<{ video_url: string | null }[]>`delete from episodes where id = ${epId} returning video_url`;
  if (!del) return c.json({ error: 'NOT_FOUND' }, 404);
  await removeStoredFile(del.video_url);
  await sql`insert into admin_audit (actor, action, target) values (${c.get('adminEmail')}, 'delete_episode', ${epId})`;
  return c.json({ ok: true });
});

/** Space left for episode videos (the Railway volume is small on the current plan). */
admin.get('/storage', async (c) => c.json({ ...(await storageSpace()), maxUploadBytes: MAX_UPLOAD_BYTES }));

admin.get('/users', async (c) => {
  const q = (c.req.query('q') ?? '').replace(/\s/g, '');
  const rows = await sql`select u.id, u.kind, u.name, u.phone, u.created_at, b.balance
                         from users u join wallet_balances b on b.user_id = u.id
                         where u.deleted_at is null and (${q} = '' or u.phone like ${'%' + q + '%'} or u.id::text = ${q})
                         order by u.created_at desc limit 50`;
  return c.json({ users: rows });
});

admin.get('/users/:id', async (c) => {
  const id = z.string().uuid().parse(c.req.param('id'));
  const [u] = await sql`select id, kind, name, phone, lang, created_at from users where id = ${id}`;
  if (!u) return c.json({ error: 'NOT_FOUND' }, 404);
  const ledger = await sql`select id, delta, reason, ref, actor, note, created_at from coin_ledger where user_id = ${id} order by id desc limit 200`;
  return c.json({ user: u, wallet: await wallet.getWallet(id), ledger });
});

admin.post('/users/:id/adjust', async (c) => {
  const id = z.string().uuid().parse(c.req.param('id'));
  const b = await body(c, z.object({ delta: z.number().int().refine((n) => n !== 0 && Math.abs(n) <= 100_000), reason: z.string().trim().min(3).max(200) }));
  return c.json(await wallet.adminAdjust(c.get('adminEmail'), id, b.delta, b.reason));
});

admin.get('/audit', async (c) => c.json({ audit: await sql`select * from admin_audit order by id desc limit 200` }));

app.route('/v1/admin', admin);
