/**
 * Offline mock of the API (used by the screen tests via jest.setup.js). The real client is api.ts.
 * Original note: API seam for the app.
 *
 * Everything the UI needs from the backend goes through this file. Right now it
 * talks to an in-memory mock "server" (persisted in AsyncStorage) that follows
 * the brief's money rules, so screens behave realistically. When Supabase /
 * RevenueCat / AdMob are wired up, replace the bodies here and keep the
 * signatures; screens should not need to change.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COIN_PACKS, ECONOMY, SERIES, VIP_PLANS, buildEpisodes } from '@/data/mock';
import type { Episode, FeedItem, Progress, Series, User, VipPlan } from '@/data/types';

const DB_KEY = 'mock-db-v1';
const latency = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date().toISOString().slice(0, 10);

export type LedgerEntry = {
  id: string;
  at: number;
  delta: number;
  reason: 'welcome' | 'checkin' | 'ad' | 'task' | 'purchase' | 'unlock' | 'unlock_bundle' | 'refund' | 'admin';
  ref?: string;
};

export type Wallet = {
  balance: number;
  vipPlan: VipPlan['id'] | null;
  vipRenewsAt: number | null;
  unlocked: string[]; // episode ids
  adsToday: number;
  adsDate: string;
  /** Matches the real API's IST "today". */
  today: string;
  checkInStreak: number;
  lastCheckIn: string | null;
  tasks: { welcome: boolean; notifications: boolean; follow: boolean };
};

type Db = {
  wallet: Wallet;
  ledger: LedgerEntry[]; // append-only
  user: User | null;
  progress: Record<string, Progress>;
  following: string[];
};

const emptyDb = (): Db => ({
  wallet: {
    balance: 0,
    vipPlan: null,
    vipRenewsAt: null,
    unlocked: [],
    adsToday: 0,
    adsDate: today(),
    today: today(),
    checkInStreak: 0,
    lastCheckIn: null,
    tasks: { welcome: false, notifications: false, follow: false },
  },
  ledger: [],
  user: null,
  progress: {},
  following: [],
});

let db: Db | null = null;

async function load(): Promise<Db> {
  if (db) return db;
  const raw = await AsyncStorage.getItem(DB_KEY);
  db = raw ? { ...emptyDb(), ...JSON.parse(raw) } : emptyDb();
  if (db!.wallet.adsDate !== today()) db!.wallet = { ...db!.wallet, adsToday: 0, adsDate: today() };
  db!.wallet.today = today();
  return db!;
}
async function save() {
  if (db) await AsyncStorage.setItem(DB_KEY, JSON.stringify(db));
}
function credit(d: Db, delta: number, reason: LedgerEntry['reason'], ref?: string) {
  d.ledger.push({ id: `${Date.now()}-${d.ledger.length}`, at: Date.now(), delta, reason, ref });
  d.wallet.balance += delta;
}

export class ApiError extends Error {
  constructor(public code: 'INSUFFICIENT_COINS' | 'AD_LIMIT' | 'ALREADY_CLAIMED' | 'BAD_OTP' | 'NOT_FOUND') {
    super(code);
  }
}

// ---------- Catalog ----------

export async function getFeed(): Promise<FeedItem[]> {
  await latency(150);
  return SERIES.map((series, i) => ({ kind: i === 0 ? 'episode1' : 'trailer', series }));
}

export async function getSeriesList(): Promise<Series[]> {
  await latency(150);
  return SERIES;
}

export function getSeriesSync(id: string): Series | undefined {
  return SERIES.find((s) => s.id === id);
}

export async function getEpisodesRaw(seriesId: string): Promise<Episode[]> {
  const s = getSeriesSync(seriesId);
  if (!s) throw new ApiError('NOT_FOUND');
  return buildEpisodes(s);
}

export type EpisodeView = Episode & { locked: boolean };

/** Same contract as the real API: locked episodes have no video URL. */
export async function getEpisodesForViewer(seriesId: string): Promise<EpisodeView[]> {
  const s = getSeriesSync(seriesId);
  if (!s) throw new ApiError('NOT_FOUND');
  const d = await load();
  return buildEpisodes(s).map((e) => {
    const open = isEpisodeOpen(d.wallet, s, e.number);
    return { ...e, locked: !open, videoUrl: open ? e.videoUrl : null };
  });
}

export async function searchSeries(q: string): Promise<Series[]> {
  const n = q.trim().toLowerCase();
  if (!n) return SERIES;
  return SERIES.filter((s) => s.title.en.toLowerCase().includes(n) || s.title.hi.includes(q.trim()));
}

export const coinPacks = () => COIN_PACKS;
export const vipPlans = () => VIP_PLANS;

// ---------- Wallet & unlocks ----------

export async function getState() {
  const d = await load();
  return { wallet: d.wallet, user: d.user, progress: d.progress, following: d.following, ledger: d.ledger };
}

// Money rules are shared with web/admin.
export { bundlePrice, episodeId, isEpisodeOpen } from '@drama/shared';
import { bundlePrice, episodeId, isEpisodeOpen } from '@drama/shared';

/** First-launch welcome bonus (server grants once per device/user). */
export async function claimWelcome() {
  const d = await load();
  if (!d.wallet.tasks.welcome) {
    credit(d, ECONOMY.welcomeBonus, 'welcome');
    d.wallet.tasks.welcome = true;
    await save();
  }
  return d.wallet;
}

/** Unlock one episode in a single transaction (server: unique user+episode). */
export async function unlockEpisode(series: Series, n: number) {
  await latency();
  const d = await load();
  const id = episodeId(series.id, n);
  if (d.wallet.unlocked.includes(id)) return d.wallet;
  if (d.wallet.balance < series.coinPrice) throw new ApiError('INSUFFICIENT_COINS');
  credit(d, -series.coinPrice, 'unlock', id);
  d.wallet.unlocked = [...d.wallet.unlocked, id];
  await save();
  return d.wallet;
}


/** "Next 10" at 10% off, starting from episode `from`. */
export async function unlockBundle(series: Series, from: number) {
  await latency();
  const d = await load();
  const price = bundlePrice(series);
  if (d.wallet.balance < price) throw new ApiError('INSUFFICIENT_COINS');
  const ids = Array.from({ length: ECONOMY.bundleSize }, (_, i) => from + i)
    .filter((n) => n <= series.episodeCount)
    .map((n) => episodeId(series.id, n));
  credit(d, -price, 'unlock_bundle', ids.join(','));
  d.wallet.unlocked = Array.from(new Set([...d.wallet.unlocked, ...ids]));
  await save();
  return d.wallet;
}

// ---------- Purchases (RevenueCat later) ----------

export async function purchaseCoins(packId: string) {
  await latency(900);
  const pack = COIN_PACKS.find((p) => p.id === packId);
  if (!pack) throw new ApiError('NOT_FOUND');
  const d = await load();
  credit(d, pack.coins, 'purchase', `mock-txn-${Date.now()}`);
  await save();
  return { wallet: d.wallet, added: pack.coins };
}

export async function purchaseVip(planId: VipPlan['id']) {
  await latency(900);
  const d = await load();
  const days = planId === 'vip_weekly' ? 7 : 30;
  d.wallet.vipPlan = planId;
  d.wallet.vipRenewsAt = Date.now() + days * 86400000;
  await save();
  return d.wallet;
}

export async function restorePurchases() {
  await latency(900);
  return (await load()).wallet;
}

// ---------- Free coins ----------

export async function checkIn() {
  await latency();
  const d = await load();
  if (d.wallet.lastCheckIn === today()) throw new ApiError('ALREADY_CLAIMED');
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const streak = d.wallet.lastCheckIn === yesterday ? (d.wallet.checkInStreak % 7) + 1 : 1;
  credit(d, ECONOMY.checkInRewards[streak - 1], 'checkin');
  d.wallet.checkInStreak = streak;
  d.wallet.lastCheckIn = today();
  await save();
  return d.wallet;
}

/**
 * Rewarded ad. In production the reward is granted ONLY by the ad network's
 * signed server-to-server callback; the app just polls for confirmation.
 * If `unlock` is passed, the reward unlocks that episode instead of giving coins.
 */
export async function confirmAdReward(unlock?: { series: Series; n: number }) {
  await latency(1800);
  const d = await load();
  if (d.wallet.adsToday >= ECONOMY.adsPerDay) throw new ApiError('AD_LIMIT');
  d.wallet.adsToday += 1;
  if (unlock) {
    const id = episodeId(unlock.series.id, unlock.n);
    d.wallet.unlocked = Array.from(new Set([...d.wallet.unlocked, id]));
    d.ledger.push({ id: `${Date.now()}`, at: Date.now(), delta: 0, reason: 'ad', ref: id });
  } else {
    credit(d, ECONOMY.adReward, 'ad');
  }
  await save();
  return d.wallet;
}

export async function claimTask(task: 'notifications' | 'follow') {
  const d = await load();
  if (d.wallet.tasks[task]) throw new ApiError('ALREADY_CLAIMED');
  credit(d, task === 'notifications' ? ECONOMY.notificationsReward : ECONOMY.followReward, 'task', task);
  d.wallet.tasks = { ...d.wallet.tasks, [task]: true };
  await save();
  return d.wallet;
}

export async function toggleFollow(seriesId: string) {
  const d = await load();
  d.following = d.following.includes(seriesId) ? d.following.filter((x) => x !== seriesId) : [...d.following, seriesId];
  await save();
  return d.following;
}

// ---------- Progress ----------

export async function saveProgress(p: Omit<Progress, 'updatedAt'>) {
  const d = await load();
  d.progress[p.seriesId] = { ...p, updatedAt: Date.now() };
  await save();
  return d.progress;
}

// ---------- Auth (Apple / Google / phone OTP, guest merge) ----------

export async function signIn(provider: User['provider'], phone?: string) {
  await latency(700);
  const d = await load();
  // Server merges the guest wallet into the account here.
  d.user = { id: 'user-1', name: 'Sunita Sharma', phone, provider };
  await save();
  return d.user;
}

export async function sendOtp(_phone: string) {
  await latency(500);
}

export async function verifyOtp(phone: string, code: string) {
  await latency(700);
  if (code.length !== 6) throw new ApiError('BAD_OTP');
  return signIn('phone', phone);
}

export async function signOut() {
  const d = await load();
  d.user = null;
  await save();
}

export async function deleteAccount() {
  await latency(700);
  db = emptyDb();
  await save();
}

/** Dev helper: wipe everything to see first launch again. */
export async function resetAll() {
  db = emptyDb();
  await save();
}

export const getEpisodes = getEpisodesForViewer;
