import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { sql } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { seed } from '../src/seed.js';

const S = 'mehendi-ke-raaz';

beforeAll(async () => {
  await migrate(() => {});
  await seed(() => {});
});
afterAll(async () => {
  await sql.end();
});

async function call(path: string, opts: { method?: string; token?: string; body?: unknown } = {}) {
  const res = await app.request(`/v1${path}`, {
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, json: (await res.json()) as any };
}
const guest = async () => (await call('/auth/guest', { body: {} })).json.token as string;
const balance = async (t: string) => (await call('/me', { token: t })).json.wallet.balance as number;
const buy = (t: string, packId: string) => call('/me/dev/purchase', { token: t, body: { packId } });

describe('wallet rules', () => {
  it('gives the welcome bonus once', async () => {
    const t = await guest();
    expect(await balance(t)).toBe(50);
  });

  it('refuses to unlock without enough coins and charges nothing', async () => {
    const t = await guest();
    const r = await call('/me/unlock', { token: t, body: { seriesId: S, episode: 11 } });
    expect(r.status).toBe(402);
    expect(r.json.error).toBe('INSUFFICIENT_COINS');
    expect(await balance(t)).toBe(50);
  });

  it('free episodes cost nothing', async () => {
    const t = await guest();
    const r = await call('/me/unlock', { token: t, body: { seriesId: S, episode: 3 } });
    expect(r.json.charged).toBe(0);
  });

  it('charges once even for 5 simultaneous unlock requests', async () => {
    const t = await guest();
    await buy(t, 'coins_100');
    const rs = await Promise.all(Array.from({ length: 5 }, () => call('/me/unlock', { token: t, body: { seriesId: S, episode: 11 } })));
    expect(rs.map((r) => r.json.charged).sort()).toEqual([0, 0, 0, 0, 60]);
    expect(await balance(t)).toBe(90);
  });

  it('next-10 bundle costs 540 and opens 11–20', async () => {
    const t = await guest();
    await buy(t, 'coins_600');
    const r = await call('/me/unlock/bundle', { token: t, body: { seriesId: S, from: 11 } });
    expect(r.json.charged).toBe(540);
    expect(await balance(t)).toBe(110);
    const eps = (await call(`/series/${S}`, { token: t })).json.episodes as { number: number; locked: boolean }[];
    expect(eps.filter((e) => e.number >= 11 && e.number <= 20).every((e) => !e.locked)).toBe(true);
    expect(eps.find((e) => e.number === 21)!.locked).toBe(true);
  });

  it('hides video URLs of locked episodes', async () => {
    const r = await call(`/series/${S}`);
    const ep11 = r.json.episodes[10];
    expect(ep11.locked).toBe(true);
    expect(ep11.videoUrl).toBeNull();
  });

  it('VIP opens every episode', async () => {
    const t = await guest();
    await call('/me/dev/purchase', { token: t, body: { plan: 'vip_monthly' } });
    const eps = (await call(`/series/${S}`, { token: t })).json.episodes as { locked: boolean }[];
    expect(eps.every((e) => !e.locked)).toBe(true);
  });

  it('daily check-in pays once per day', async () => {
    const t = await guest();
    expect((await call('/me/checkin', { token: t, body: {} })).json.reward).toBe(5);
    expect((await call('/me/checkin', { token: t, body: {} })).status).toBe(409);
  });

  it('caps rewarded ads at 10 a day', async () => {
    const t = await guest();
    for (let i = 0; i < 10; i++) expect((await call('/me/dev/ad', { token: t, body: {} })).status).toBe(200);
    expect((await call('/me/dev/ad', { token: t, body: {} })).json.error).toBe('AD_LIMIT');
    expect(await balance(t)).toBe(50 + 10 * 10);
  });
});

describe('database guards', () => {
  it('ledger lines cannot be updated or deleted', async () => {
    await expect(sql`update coin_ledger set delta = 1 where id = (select min(id) from coin_ledger)`).rejects.toThrow(/append-only/);
    await expect(sql`delete from coin_ledger where id = (select min(id) from coin_ledger)`).rejects.toThrow(/append-only/);
  });

  it('a store transaction is credited only once', async () => {
    const [u] = await sql`insert into users default values returning id`;
    const txn = `GPA.test-${Date.now()}-${Math.random()}`;
    const add = () => sql`insert into coin_ledger (user_id, delta, reason, ref) values (${u.id}, 300, 'purchase', ${txn})`;
    await add();
    await expect(add()).rejects.toThrow(/duplicate key/);
  });
});

describe('auth', () => {
  it('phone OTP upgrades the guest and keeps coins + unlocks', async () => {
    const t = await guest();
    await buy(t, 'coins_100');
    await call('/me/unlock', { token: t, body: { seriesId: S, episode: 11 } });
    const phone = `+9199${Date.now().toString().slice(-8)}`;
    await call('/auth/otp/send', { body: { phone } });
    expect((await call('/auth/otp/verify', { token: t, body: { phone, code: '000000' } })).status).toBe(400);
    const ok = await call('/auth/otp/verify', { token: t, body: { phone, code: '123456' } });
    const me = (await call('/me', { token: ok.json.token })).json;
    expect(me.user.kind).toBe('member');
    expect(me.wallet.balance).toBe(90);
    expect(me.wallet.unlocked).toContain(`${S}-ep11`);
  });

  it('signing in on a second device merges that guest into the account', async () => {
    const phone = `+9198${Date.now().toString().slice(-8)}`;
    const a = await guest();
    await call('/auth/otp/send', { body: { phone } });
    const member = (await call('/auth/otp/verify', { token: a, body: { phone, code: '123456' } })).json.token;
    const b = await guest(); // new device: its own 50 welcome coins
    await buy(b, 'coins_100'); // plus a purchase on that device
    await call('/auth/otp/send', { body: { phone } });
    const again = (await call('/auth/otp/verify', { token: b, body: { phone, code: '123456' } })).json.token;
    // The purchase moves over; the second welcome bonus does not (no coin farming by signing out/in).
    expect(await balance(again)).toBe(150);
    expect(await balance(member)).toBe(150);
  });

  it('rejects requests without a token', async () => {
    expect((await call('/me')).status).toBe(401);
  });
});

describe('admin', () => {
  it('requires login, then grants coins with a ledger line and audit entry', async () => {
    const t = await guest();
    const me = (await call('/me', { token: t })).json.user.id as string;
    expect((await call(`/admin/users/${me}`)).status).toBe(401);
    expect((await call('/admin/login', { body: { email: 'admin@test.dev', password: 'nope' } })).status).toBe(401);
    const admin = (await call('/admin/login', { body: { email: 'admin@test.dev', password: 'pw' } })).json.token;
    const r = await call(`/admin/users/${me}/adjust`, { token: admin, body: { delta: 100, reason: 'Ticket #482' } });
    expect(r.json.balance).toBe(150);
    expect((await call(`/admin/users/${me}/adjust`, { token: admin, body: { delta: -500, reason: 'too much' } })).status).toBe(402);
    const detail = (await call(`/admin/users/${me}`, { token: admin })).json;
    expect(detail.ledger[0]).toMatchObject({ delta: 100, reason: 'admin_grant', actor: 'admin:admin@test.dev', note: 'Ticket #482' });
  });

  it('creates a draft series, reads it back and publishes it', async () => {
    const admin = (await call('/admin/login', { body: { email: 'admin@test.dev', password: 'pw' } })).json.token;
    const title = `Test Series ${Date.now()}`;
    const created = await call('/admin/series', { token: admin, body: { title_en: title, title_hi: 'टेस्ट', coin_price: 50, genres: ['family'] } });
    expect(created.status).toBe(201);
    const id = created.json.series.id as string;
    expect(created.json.series.status).toBe('draft');
    expect((await call(`/series/${id}`)).status).toBe(404); // drafts are hidden from the app
    const detail = (await call(`/admin/series/${id}`, { token: admin })).json;
    expect(detail.series.coin_price).toBe(50);
    expect(detail.episodes).toEqual([]);
    await call(`/admin/series/${id}`, { token: admin, method: 'PUT', body: { status: 'live' } });
    expect((await call(`/series/${id}`)).status).toBe(200);
    const audit = (await call('/admin/audit', { token: admin })).json.audit.map((a: { action: string }) => a.action);
    expect(audit).toContain('create_series');
  });

  it('a scheduled series appears once its publish time has passed', async () => {
    const admin = (await call('/admin/login', { body: { email: 'admin@test.dev', password: 'pw' } })).json.token;
    const future = new Date(Date.now() + 3600_000).toISOString();
    const past = new Date(Date.now() - 60_000).toISOString();
    const id = (await call('/admin/series', { token: admin, body: { title_en: `Sched ${Date.now()}`, title_hi: 'शेड्यूल', status: 'scheduled', publish_at: future } })).json.series.id;
    expect((await call(`/series/${id}`)).status).toBe(404);
    await call(`/admin/series/${id}`, { token: admin, method: 'PUT', body: { publish_at: past } });
    expect((await call(`/series/${id}`)).status).toBe(200);
  });

  it('a user token cannot call admin routes', async () => {
    const t = await guest();
    expect((await call('/admin/series', { token: t })).status).toBe(401);
  });
});

describe('episode video upload', () => {
  const adminToken = async () => (await call('/admin/login', { body: { email: 'admin@test.dev', password: 'pw' } })).json.token as string;
  const bytes = new Uint8Array(4096).map((_, i) => i % 251);

  it('uploads a video, serves it with ranges, and deletes it', async () => {
    const admin = await adminToken();
    const id = (await call('/admin/series', { token: admin, body: { title_en: `Upload ${Date.now()}`, title_hi: 'अपलोड' } })).json.series.id as string;

    const put = (token?: string) =>
      app.request(`/v1/admin/series/${id}/episodes/3/video?duration=72&title_en=Ep%203`, {
        method: 'PUT',
        headers: { 'content-type': 'video/mp4', 'content-length': String(bytes.length), ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: bytes,
      });

    expect((await put()).status).toBe(401);
    const res = await put(admin);
    expect(res.status).toBe(201);
    const ep = ((await res.json()) as any).episode;
    expect(ep).toMatchObject({ number: 3, duration_sec: 72, title_en: 'Ep 3', mux_status: 'ready' });
    expect(ep.video_url).toMatch(new RegExp(`/media/${id}/ep3-[0-9a-f]+\\.mp4$`));

    const detail = (await call(`/admin/series/${id}`, { token: admin })).json;
    expect(detail.episodes.map((e: any) => e.number)).toEqual([3]);

    const path = new URL(ep.video_url).pathname;
    const full = await app.request(path);
    expect(full.status).toBe(200);
    expect(full.headers.get('accept-ranges')).toBe('bytes');
    expect(new Uint8Array(await full.arrayBuffer())).toEqual(bytes);

    const part = await app.request(path, { headers: { range: 'bytes=100-199' } });
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe(`bytes 100-199/${bytes.length}`);
    expect(new Uint8Array(await part.arrayBuffer())).toEqual(bytes.slice(100, 200));

    expect((await app.request('/media/..%2F..%2Fetc%2Fpasswd')).status).toBe(404);

    // Replacing keeps one file and the new URL
    const again = await put(admin);
    expect(again.status).toBe(200);
    const url2 = ((await again.json()) as any).episode.video_url;
    expect(url2).not.toBe(ep.video_url);
    expect((await app.request(path)).status).toBe(404);

    expect((await call(`/admin/series/${id}/episodes/3`, { token: admin, method: 'DELETE' })).json.ok).toBe(true);
    expect((await app.request(new URL(url2).pathname)).status).toBe(404);
    expect((await call(`/admin/series/${id}`, { token: admin })).json.episodes).toEqual([]);
  });

  it('reports free storage space to admins only', async () => {
    const admin = await adminToken();
    const r = await call('/admin/storage', { token: admin });
    expect(r.status).toBe(200);
    expect(r.json.totalBytes).toBeGreaterThan(0);
    expect(r.json.freeBytes).toBeGreaterThan(0);
    expect(r.json.freeBytes).toBeLessThanOrEqual(r.json.totalBytes);
    expect(r.json.maxUploadBytes).toBeGreaterThan(0);
    expect((await call('/admin/storage', { token: await guest() })).status).toBe(401);
  });

  it('refuses non-video bodies and deleting an unlocked episode', async () => {
    const admin = await adminToken();
    const bad = await app.request(`/v1/admin/series/${S}/episodes/2/video`, {
      method: 'PUT', headers: { 'content-type': 'text/plain', authorization: `Bearer ${admin}` }, body: 'hi',
    });
    expect(bad.status).toBe(415);
    const t = await guest();
    await buy(t, 'coins_100');
    await call('/me/unlock', { token: t, body: { seriesId: S, episode: 11 } });
    const del = await call(`/admin/series/${S}/episodes/11`, { token: admin, method: 'DELETE' });
    expect(del.status).toBe(409);
    expect(del.json.error).toBe('HAS_UNLOCKS');
  });
});
