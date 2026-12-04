'use client';

/**
 * Web user's state, backed by apps/api. First visit creates a guest account (+50 welcome coins);
 * signing in with phone OTP moves that guest's coins/unlocks to the account (server-side merge).
 * Components read state with useWeb() and change it through `actions`; every action goes to the API
 * and then refreshes from GET /v1/me, so the server stays the source of truth.
 */
import { SERIES, type Episode, type Lang, type Series, type VipPlan } from '@drama/shared';
import { useEffect, useSyncExternalStore } from 'react';
import { ApiError, api, getToken, setToken } from './api';

export type WebState = {
  ready: boolean;
  offline: boolean;
  lang: Lang;
  balance: number;
  unlocked: string[];
  vipPlan: VipPlan['id'] | null;
  user: { name: string; phone?: string } | null;
  following: string[];
  progress: Record<string, { episode: number; at: number }>;
  catalog: Series[];
};

type MeResponse = {
  user: { id: string; kind: 'guest' | 'member'; name: string | null; phone: string | null; lang: Lang };
  wallet: {
    balance: number; vipPlan: VipPlan['id'] | null; unlocked: string[]; following: string[];
    progress: Record<string, { episode: number; positionSec: number; updatedAt: string }>;
  };
};

const LANG_KEY = 'drama-web-lang';
const SERVER_STATE: WebState = {
  ready: false, offline: false, lang: 'en', balance: 0, unlocked: [], vipPlan: null, user: null, following: [], progress: {},
  catalog: SERIES, // prerendered pages show the bundled catalog until the live one loads
};

let state: WebState = SERVER_STATE;
let started = false;
const listeners = new Set<() => void>();

function set(patch: Partial<WebState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

async function ensureGuest() {
  if (getToken()) return;
  const { token } = await api<{ token: string }>('/auth/guest', { body: { lang: state.lang }, auth: false });
  setToken(token);
}

/** Reload wallet + user from the API. Recovers from an expired/deleted account by starting a new guest. */
export async function refresh() {
  try {
    await ensureGuest();
    const me = await api<MeResponse>('/me');
    const w = me.wallet;
    set({
      ready: true,
      offline: false,
      balance: w.balance,
      unlocked: w.unlocked,
      vipPlan: w.vipPlan,
      following: w.following,
      progress: Object.fromEntries(Object.entries(w.progress).map(([id, p]) => [id, { episode: p.episode, at: Date.parse(p.updatedAt) }])),
      user: me.user.kind === 'member' ? { name: me.user.name ?? me.user.phone ?? 'Member', phone: me.user.phone ?? undefined } : null,
    });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 404)) {
      setToken(null);
      return refresh();
    }
    set({ ready: true, offline: true });
  }
}

async function loadCatalog() {
  try {
    const { series } = await api<{ series: Series[] }>('/catalog', { auth: false });
    set({ catalog: series });
  } catch {
    /* keep the bundled catalog */
  }
}

function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const lang = window.localStorage.getItem(LANG_KEY);
  if (lang === 'hi' || lang === 'en') set({ lang });
  void refresh();
  void loadCatalog();
}

export function useWeb(): WebState {
  const s = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => SERVER_STATE,
  );
  useEffect(start, []);
  return s;
}

/** Same rule as the server (the server decides; this only draws lock icons). */
export const canWatch = (s: WebState, series: Series, n: number) =>
  n <= series.freeEpisodes || !!s.vipPlan || s.unlocked.includes(`${series.id}-ep${n}`);

export type Result = { ok: true } | { ok: false; reason: 'INSUFFICIENT_COINS' | 'ERROR' };

async function run(fn: () => Promise<unknown>): Promise<Result> {
  try {
    await fn();
    await refresh();
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e instanceof ApiError && e.code === 'INSUFFICIENT_COINS' ? 'INSUFFICIENT_COINS' : 'ERROR' };
  }
}

export type EpisodeView = Episode & { locked: boolean };

export const actions = {
  setLang(lang: Lang) {
    window.localStorage.setItem(LANG_KEY, lang);
    set({ lang });
    if (getToken()) void api('/me', { method: 'PATCH', body: { lang } }).catch(() => {});
  },
  /** Series + episodes for this viewer: video URLs only come back for episodes they may watch. */
  async loadSeries(id: string) {
    await ensureGuest();
    return api<{ series: Series; episodes: EpisodeView[] }>(`/series/${id}`);
  },
  unlockEpisode: (series: Series, n: number) => run(() => api('/me/unlock', { body: { seriesId: series.id, episode: n } })),
  unlockBundle: (series: Series, from: number) => run(() => api('/me/unlock/bundle', { body: { seriesId: series.id, from } })),
  /** Demo checkout: the API's dev purchase. Production: Stripe Checkout + webhook credits the coins. */
  async buyCoins(packId: string) {
    const r = await api<{ credited: number }>('/me/dev/purchase', { body: { packId } });
    await refresh();
    return r.credited;
  },
  async buyVip(plan: VipPlan['id']) {
    await api('/me/dev/purchase', { body: { plan } });
    await refresh();
  },
  toggleFollow: (seriesId: string) => run(() => api(`/me/follow/${seriesId}`, { body: {} })),
  saveProgress(seriesId: string, episode: number, positionSec = 0) {
    void api('/me/progress', { method: 'PUT', body: { seriesId, episode, positionSec } }).then(refresh, () => {});
  },
  sendOtp: (phone: string) => api('/auth/otp/send', { body: { phone }, auth: false }),
  async verifyOtp(phone: string, code: string) {
    const { token } = await api<{ token: string }>('/auth/otp/verify', { body: { phone, code } });
    setToken(token);
    await refresh();
  },
  /** Signing out starts a fresh guest; the account's coins stay on the account. */
  async signOut() {
    setToken(null);
    await refresh();
  },
};
