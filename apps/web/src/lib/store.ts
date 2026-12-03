'use client';

/**
 * Browser-side mock of the web user's wallet, kept in localStorage.
 * Follows the brief's money rules (append-only ledger, one charge per episode).
 * Replaced by Supabase + Stripe webhooks later; components only use the hooks/actions below.
 */
import { useSyncExternalStore } from 'react';
import { COIN_PACKS, ECONOMY, bundlePrice, episodeId, isEpisodeOpen, type Lang, type Series, type VipPlan } from '@drama/shared';

export type LedgerLine = { at: number; delta: number; reason: string; ref?: string };
export type WebState = {
  lang: Lang;
  balance: number;
  ledger: LedgerLine[];
  unlocked: string[];
  vipPlan: VipPlan['id'] | null;
  user: { name: string; method: 'apple' | 'google' | 'phone'; phone?: string } | null;
  following: string[];
  progress: Record<string, { episode: number; at: number }>;
};

const KEY = 'drama-web-v1';
const fresh = (): WebState => ({
  lang: 'en',
  balance: ECONOMY.welcomeBonus,
  ledger: [{ at: Date.now(), delta: ECONOMY.welcomeBonus, reason: 'welcome' }],
  unlocked: [],
  vipPlan: null,
  user: null,
  following: [],
  progress: {},
});

/** What the server render and the first client render use (no localStorage on the server). */
const SERVER_STATE: WebState = { ...fresh(), ledger: [] };

let state: WebState | null = null;
const listeners = new Set<() => void>();

function read(): WebState {
  if (state) return state;
  if (typeof window === 'undefined') return SERVER_STATE;
  try {
    const raw = window.localStorage.getItem(KEY);
    state = raw ? { ...fresh(), ...JSON.parse(raw) } : fresh();
  } catch {
    state = fresh();
  }
  if (!window.localStorage.getItem(KEY)) window.localStorage.setItem(KEY, JSON.stringify(state));
  return state!;
}

function write(next: WebState) {
  state = next;
  window.localStorage.setItem(KEY, JSON.stringify(next));
  document.documentElement.lang = next.lang;
  listeners.forEach((l) => l());
}

function credit(s: WebState, delta: number, reason: string, ref?: string): WebState {
  return { ...s, balance: s.balance + delta, ledger: [...s.ledger, { at: Date.now(), delta, reason, ref }] };
}

export function useWeb(): WebState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => SERVER_STATE,
  );
}

export const canWatch = (s: WebState, series: Series, n: number) => isEpisodeOpen(s, series, n);

export type Result = { ok: true } | { ok: false; reason: 'INSUFFICIENT_COINS' };

export const actions = {
  setLang(lang: Lang) {
    write({ ...read(), lang });
  },
  unlockEpisode(series: Series, n: number): Result {
    const s = read();
    const id = episodeId(series.id, n);
    if (s.unlocked.includes(id)) return { ok: true };
    if (s.balance < series.coinPrice) return { ok: false, reason: 'INSUFFICIENT_COINS' };
    const next = credit(s, -series.coinPrice, 'unlock', id);
    write({ ...next, unlocked: [...next.unlocked, id] });
    return { ok: true };
  },
  unlockBundle(series: Series, from: number): Result {
    const s = read();
    const price = bundlePrice(series);
    if (s.balance < price) return { ok: false, reason: 'INSUFFICIENT_COINS' };
    const ids = Array.from({ length: ECONOMY.bundleSize }, (_, i) => from + i)
      .filter((n) => n <= series.episodeCount)
      .map((n) => episodeId(series.id, n));
    const next = credit(s, -price, 'unlock_bundle', ids.join(','));
    write({ ...next, unlocked: Array.from(new Set([...next.unlocked, ...ids])) });
    return { ok: true };
  },
  /** Stripe Checkout later; for now the demo checkout calls this on "Pay". */
  buyCoins(packId: string) {
    const pack = COIN_PACKS.find((p) => p.id === packId);
    if (!pack) return 0;
    write(credit(read(), pack.coins, 'purchase', `demo_${Date.now()}`));
    return pack.coins;
  },
  buyVip(plan: VipPlan['id']) {
    write({ ...read(), vipPlan: plan });
  },
  toggleFollow(seriesId: string) {
    const s = read();
    write({ ...s, following: s.following.includes(seriesId) ? s.following.filter((x) => x !== seriesId) : [...s.following, seriesId] });
  },
  saveProgress(seriesId: string, episode: number) {
    const s = read();
    write({ ...s, progress: { ...s.progress, [seriesId]: { episode, at: Date.now() } } });
  },
  signIn(method: 'apple' | 'google' | 'phone', phone?: string) {
    // The server merges this browser's guest wallet into the account here.
    write({ ...read(), user: { name: 'Sunita Sharma', method, phone } });
  },
  signOut() {
    write({ ...read(), user: null });
  },
};
