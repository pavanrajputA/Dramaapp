/**
 * Runs the real mobile API client (src/services/api.ts) against a running apps/api.
 * Skipped unless API_TEST_URL is set, e.g.:
 *   API_TEST_URL=http://localhost:4000 npx jest api.integration
 */
const URL = process.env.API_TEST_URL;
const d = URL ? describe : describe.skip;
jest.setTimeout(30000); // several round trips per test; production is slower than localhost

/** The React Native Jest preset replaces fetch with a stub; use a tiny real one over node:http(s). */
function nodeFetch(input: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  type Res = { statusCode?: number; on: (ev: string, cb: (chunk?: unknown) => void) => void };
  type Req = { on: (ev: string, cb: (e: unknown) => void) => void; write: (b: string) => void; end: () => void };
  const http = jest.requireActual(input.startsWith('https:') ? 'https' : 'http') as { request: (url: string, o: object, cb: (res: Res) => void) => Req };
  return new Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>((resolve, reject) => {
    const req = http.request(input, { method: init.method ?? 'GET', headers: init.headers }, (res) => {
      let raw = '';
      res.on('data', (c) => (raw += String(c)));
      res.on('end', () => {
        const status = res.statusCode ?? 0;
        resolve({ ok: status >= 200 && status < 300, status, json: async () => JSON.parse(raw || '{}') });
      });
    });
    req.on('error', reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}

d('mobile API client against the real API', () => {
  let api: typeof import('../api');

  beforeAll(async () => {
    process.env.EXPO_PUBLIC_API_URL = URL;
    (globalThis as unknown as { fetch: unknown }).fetch = nodeFetch;
    jest.useRealTimers();
    api = jest.requireActual('../api');
    await api.resetAll();
  });

  const series = () => api.getSeriesSync('mehendi-ke-raaz')!;

  it('creates a guest with the welcome bonus', async () => {
    const { wallet, user } = await api.getState();
    expect(wallet.balance).toBe(50);
    expect(user).toBeNull();
    expect(wallet.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('loads the live catalog and hides locked video URLs', async () => {
    const list = await api.getSeriesList();
    expect(list.length).toBeGreaterThanOrEqual(8);
    const eps = await api.getEpisodes('mehendi-ke-raaz');
    expect(eps[0].locked).toBe(false);
    expect(eps[0].videoUrl).toBeTruthy();
    expect(eps[10].locked).toBe(true);
    expect(eps[10].videoUrl).toBeNull();
  });

  it('refuses to unlock without enough coins', async () => {
    await expect(api.unlockEpisode(series(), 11)).rejects.toMatchObject({ code: 'INSUFFICIENT_COINS' });
  });

  it('buys coins, unlocks, and the episode video becomes available', async () => {
    const r = await api.purchaseCoins('coins_300');
    expect(r.added).toBe(300);
    const w = await api.unlockEpisode(series(), 11);
    expect(w.balance).toBe(290);
    expect(api.isEpisodeOpen(w, series(), 11)).toBe(true);
    const eps = await api.getEpisodes('mehendi-ke-raaz');
    expect(eps[10].videoUrl).toBeTruthy();
  });

  it('check-in once per day, ad unlocks an episode', async () => {
    const w = await api.checkIn();
    expect(w.lastCheckIn).toBe(w.today);
    await expect(api.checkIn()).rejects.toMatchObject({ code: 'ALREADY_CLAIMED' });
    const w2 = await api.confirmAdReward({ series: series(), n: 12 });
    expect(w2.unlocked).toContain('mehendi-ke-raaz-ep12');
  });

  it('saves progress on the server', async () => {
    const p = await api.saveProgress({ seriesId: 'mehendi-ke-raaz', episode: 11, positionSec: 42.7 });
    expect(p['mehendi-ke-raaz']).toMatchObject({ episode: 11, positionSec: 42 });
  });

  it('phone OTP keeps coins and unlocks; wrong code is rejected', async () => {
    const phone = `+9197${String(Date.now()).slice(-8)}`;
    await api.sendOtp(phone);
    await expect(api.verifyOtp(phone, '000000')).rejects.toMatchObject({ code: 'BAD_OTP' });
    const user = await api.verifyOtp(phone, '123456');
    expect(user.phone).toBe(phone);
    const { wallet } = await api.getState();
    expect(wallet.balance).toBe(295);
    expect(wallet.unlocked).toEqual(expect.arrayContaining(['mehendi-ke-raaz-ep11', 'mehendi-ke-raaz-ep12']));
  });

  it('delete account starts over as a new guest', async () => {
    await api.deleteAccount();
    const { wallet, user } = await api.getState();
    expect(user).toBeNull();
    expect(wallet.balance).toBe(50);
    expect(wallet.unlocked).toEqual([]);
  });
});
