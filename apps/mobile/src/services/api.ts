/**
 * API client for apps/api. Screens import this module as `api`; the function names match the
 * old mock (still in mockServer.ts, used by the screen tests) so the UI did not have to change.
 *
 * Money rules run on the server. The app keeps a token (guest or member) in AsyncStorage and
 * mirrors the wallet from GET /v1/me after every change.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COIN_PACKS, ECONOMY, SERIES, VIP_PLANS, bundlePrice as sharedBundlePrice, episodeId as sharedEpisodeId } from '@drama/shared';
import type { Episode, FeedItem, Lang, Progress, Series, User, VipPlan } from '@/data/types';

/** Simulator/dev: EXPO_PUBLIC_API_URL=http://localhost:4000. Builds without it use production. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://dramaapp-production-9d9d3bce.up.railway.app').replace(/\/$/, '');
const TOKEN_KEY = 'drama-token';

export class ApiError extends Error {
  constructor(public code: 'INSUFFICIENT_COINS' | 'AD_LIMIT' | 'ALREADY_CLAIMED' | 'BAD_OTP' | 'NOT_FOUND' | 'NETWORK' | 'SERVER', public status = 0) {
    super(code);
  }
}

export type Wallet = {
  balance: number;
  vipPlan: VipPlan['id'] | null;
  vipRenewsAt: number | null;
  unlocked: string[];
  adsToday: number;
  /** Server's "today" in India time (YYYY-MM-DD); check-in and the ad cap reset at IST midnight. */
  today: string;
  checkInStreak: number;
  lastCheckIn: string | null;
  tasks: { welcome: boolean; notifications: boolean; follow: boolean };
};

type MeResponse = {
  user: { id: string; kind: 'guest' | 'member'; name: string | null; phone: string | null; lang: Lang };
  wallet: Omit<Wallet, 'vipRenewsAt'> & {
    vipRenewsAt: string | null;
    following: string[];
    progress: Record<string, { episode: number; positionSec: number; updatedAt: string }>;
  };
};

// ---------- HTTP ----------

let token: string | null = null;
async function getToken() {
  if (token === null) token = await AsyncStorage.getItem(TOKEN_KEY);
  return token;
}
async function setToken(t: string | null) {
  token = t;
  if (t) await AsyncStorage.setItem(TOKEN_KEY, t);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

async function http<T>(path: string, opts: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const t = opts.auth === false ? null : await getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}/v1${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError('NETWORK');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    const known = ['INSUFFICIENT_COINS', 'AD_LIMIT', 'ALREADY_CLAIMED', 'BAD_OTP', 'NOT_FOUND'];
    throw new ApiError((known.includes(data.error ?? '') ? data.error : res.status === 404 ? 'NOT_FOUND' : 'SERVER') as ApiError['code'], res.status);
  }
  return data as T;
}

async function ensureGuest(lang: Lang = 'en') {
  if (await getToken()) return;
  const { token: t } = await http<{ token: string }>('/auth/guest', { body: { lang }, auth: false });
  await setToken(t);
}

/** Authenticated call; a revoked/expired token is replaced by a new guest once. */
async function authed<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  await ensureGuest();
  try {
    return await http<T>(path, opts);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      await setToken(null);
      await ensureGuest();
      return http<T>(path, opts);
    }
    throw e;
  }
}

// ---------- Catalog ----------

/** Last catalog from the API; starts with the bundled one so screens can render offline/instantly. */
const catalog = new Map<string, Series>(SERIES.map((s) => [s.id, s]));
let catalogOrder: string[] = SERIES.map((s) => s.id);

export async function getSeriesList(): Promise<Series[]> {
  try {
    const { series } = await http<{ series: Series[] }>('/catalog', { auth: false });
    series.forEach((s) => catalog.set(s.id, s));
    catalogOrder = series.map((s) => s.id);
  } catch {
    /* keep the cached catalog */
  }
  return catalogOrder.map((id) => catalog.get(id)!).filter(Boolean);
}

export async function getFeed(): Promise<FeedItem[]> {
  const list = await getSeriesList();
  return list.map((series, i) => ({ kind: i === 0 ? 'episode1' : 'trailer', series }));
}

export function getSeriesSync(id: string): Series | undefined {
  return catalog.get(id);
}

export type EpisodeView = Episode & { locked: boolean };

/** Episodes for this viewer. Locked episodes come back without a video URL (server decides). */
export async function getEpisodes(seriesId: string): Promise<EpisodeView[]> {
  const r = await authed<{ series: Series; episodes: (Omit<EpisodeView, 'seriesId'>)[] }>(`/series/${seriesId}`);
  catalog.set(r.series.id, r.series);
  return r.episodes.map((e) => ({ ...e, seriesId }));
}

export async function searchSeries(q: string): Promise<Series[]> {
  const n = q.trim().toLowerCase();
  const list = catalogOrder.map((id) => catalog.get(id)!).filter(Boolean);
  if (!n) return list;
  return list.filter((s) => s.title.en.toLowerCase().includes(n) || s.title.hi.includes(q.trim()));
}

export const coinPacks = () => COIN_PACKS;
export const vipPlans = () => VIP_PLANS;

// ---------- Wallet ----------

export const episodeId = sharedEpisodeId;
export const bundlePrice = sharedBundlePrice;

/** Draws lock icons only; the server re-checks on every unlock and video request. */
export function isEpisodeOpen(wallet: Wallet, series: Series, n: number) {
  return n <= series.freeEpisodes || !!wallet.vipPlan || wallet.unlocked.includes(episodeId(series.id, n));
}

const toWallet = (w: MeResponse['wallet']): Wallet => ({
  balance: w.balance,
  vipPlan: w.vipPlan,
  vipRenewsAt: w.vipRenewsAt ? Date.parse(w.vipRenewsAt) : null,
  unlocked: w.unlocked,
  adsToday: w.adsToday,
  today: w.today,
  checkInStreak: w.checkInStreak,
  lastCheckIn: w.lastCheckIn,
  tasks: w.tasks,
});

export async function getState() {
  const me = await authed<MeResponse>('/me');
  const w = me.wallet;
  const user: User | null =
    me.user.kind === 'member' ? { id: me.user.id, name: me.user.name ?? 'Member', phone: me.user.phone ?? undefined, provider: 'phone' } : null;
  const progress: Record<string, Progress> = Object.fromEntries(
    Object.entries(w.progress).map(([seriesId, p]) => [seriesId, { seriesId, episode: p.episode, positionSec: p.positionSec, updatedAt: Date.parse(p.updatedAt) }]),
  );
  return { wallet: toWallet(w), user, progress, following: w.following };
}

const wallet = async () => (await getState()).wallet;

/** The welcome bonus is granted by the server when the guest account is created. */
export async function claimWelcome() {
  return wallet();
}

export async function unlockEpisode(series: Series, n: number) {
  await authed('/me/unlock', { body: { seriesId: series.id, episode: n } });
  return wallet();
}

export async function unlockBundle(series: Series, from: number) {
  await authed('/me/unlock/bundle', { body: { seriesId: series.id, from } });
  return wallet();
}

// ---------- Purchases (RevenueCat later: the store webhook credits the server) ----------

export async function purchaseCoins(packId: string) {
  const r = await authed<{ credited: number }>('/me/dev/purchase', { body: { packId } });
  return { wallet: await wallet(), added: r.credited };
}

export async function purchaseVip(planId: VipPlan['id']) {
  await authed('/me/dev/purchase', { body: { plan: planId } });
  return wallet();
}

export async function restorePurchases() {
  return wallet();
}

// ---------- Free coins ----------

export async function checkIn() {
  await authed('/me/checkin', { body: {} });
  return wallet();
}

/** Rewarded ad. Production: the ad network's signed server callback; demo: the API's dev endpoint. */
export async function confirmAdReward(unlock?: { series: Series; n: number }) {
  await authed('/me/dev/ad', { body: unlock ? { seriesId: unlock.series.id, episode: unlock.n } : {} });
  return wallet();
}

export async function claimTask(task: 'notifications' | 'follow') {
  await authed(`/me/tasks/${task}`, { body: {} });
  return wallet();
}

export async function toggleFollow(seriesId: string) {
  await authed(`/me/follow/${seriesId}`, { body: {} });
  return (await getState()).following;
}

// ---------- Progress ----------

export async function saveProgress(p: Omit<Progress, 'updatedAt'>) {
  await authed('/me/progress', { method: 'PUT', body: { seriesId: p.seriesId, episode: p.episode, positionSec: Math.floor(p.positionSec) } });
  return (await getState()).progress;
}

// ---------- Auth ----------

/** Apple / Google need their OAuth apps (client accounts) first. */
export async function signIn(_provider: User['provider'], _phone?: string): Promise<User> {
  throw new ApiError('SERVER');
}

export async function sendOtp(phone: string) {
  await http('/auth/otp/send', { body: { phone }, auth: false });
}

export async function verifyOtp(phone: string, code: string) {
  if (code.length !== 6) throw new ApiError('BAD_OTP');
  await ensureGuest();
  try {
    const { token: t } = await http<{ token: string }>('/auth/otp/verify', { body: { phone, code } });
    await setToken(t);
  } catch (e) {
    throw e instanceof ApiError && e.status === 400 ? new ApiError('BAD_OTP', 400) : e;
  }
  return (await getState()).user!;
}

/** Signing out starts a fresh guest on this phone; the account keeps its coins. */
export async function signOut() {
  await setToken(null);
}

export async function deleteAccount() {
  await authed('/me', { method: 'DELETE' });
  await setToken(null);
}

/** Dev helper: forget this phone's account (a new guest is created on next launch). */
export async function resetAll() {
  await setToken(null);
}

export { ECONOMY };
