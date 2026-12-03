'use client';

/**
 * Tiny client store for the admin demo, persisted to localStorage so edits survive a reload.
 * REPLACED BY SUPABASE LATER: every mutation below becomes an authenticated server call
 * (with the coin ledger as an append-only table and grants going through an RPC).
 */
import { useSyncExternalStore } from 'react';
import {
  INITIAL_ACTIVITY,
  INITIAL_SERIES,
  INITIAL_USER,
  type ActivityEntry,
  type AdminSeries,
  type AdminUser,
} from './mock';

type State = { series: AdminSeries[]; user: AdminUser; activity: ActivityEntry[] };

const KEY = 'drama-admin-demo-v1';
const ME = 'You (admin@)';
const initial: State = { series: INITIAL_SERIES, user: INITIAL_USER, activity: INITIAL_ACTIVITY };

let state: State = initial;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = { ...initial, ...(JSON.parse(raw) as Partial<State>) };
  } catch {
    // Corrupt or blocked storage: keep the defaults.
  }
}

function set(next: State) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full / private mode: keep working in memory.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useAdmin() {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => initial,
  );
}

const uid = () => Math.random().toString(36).slice(2, 8);

function log(what: string): ActivityEntry {
  return { id: `a_${uid()}`, at: Date.now(), who: ME, what };
}

export function saveSeries(s: AdminSeries, action: 'draft' | 'schedule') {
  const next: AdminSeries = { ...s, status: action === 'draft' ? (s.status === 'live' ? 'live' : 'draft') : 'scheduled' };
  const exists = state.series.some((x) => x.id === s.id);
  set({
    ...state,
    series: exists ? state.series.map((x) => (x.id === s.id ? next : x)) : [next, ...state.series],
    activity: [
      log(
        action === 'draft'
          ? `Saved “${s.title.en || 'Untitled'}” as draft`
          : `Scheduled “${s.title.en || 'Untitled'}” for ${s.publishDate}, ${s.publishTime} IST`,
      ),
      ...state.activity,
    ],
  });
  return next;
}

export function retryEpisode(seriesId: string, n: number) {
  set({
    ...state,
    series: state.series.map((s) =>
      s.id !== seriesId
        ? s
        : { ...s, episodes: s.episodes.map((e) => (e.n === n ? { ...e, mux: { kind: 'transcoding', pct: 0 } } : e)) },
    ),
    activity: [log(`Retried Mux upload for episode ${n}`), ...state.activity],
  });
}

/** Append-only: grants and removals add a new ledger line; existing lines are never changed. */
export function adjustCoins(mode: 'grant' | 'remove', coins: number, reason: string) {
  const delta = mode === 'grant' ? coins : -coins;
  const line = {
    id: `l_${uid()}`,
    at: Date.now(),
    what: `Admin ${mode === 'grant' ? 'grant' : 'removal'} · ${reason}`,
    ref: `admin_${uid()}`,
    by: ME,
    delta,
  };
  set({
    ...state,
    user: { ...state.user, ledger: [line, ...state.user.ledger] },
    activity: [log(`${mode === 'grant' ? 'Granted' : 'Removed'} ${coins} coins ${mode === 'grant' ? 'to' : 'from'} ${state.user.id} · ${reason}`), ...state.activity],
  });
}

export function resetDemo() {
  set(initial);
}

export const balanceOf = (u: AdminUser) => u.ledger.reduce((sum, l) => sum + l.delta, 0);
