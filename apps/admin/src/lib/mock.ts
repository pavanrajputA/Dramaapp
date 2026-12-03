/**
 * Admin-only demo data layered on top of the shared catalog.
 * Replaced by Supabase (series, episodes, users, coin_ledger, admin_log tables) later.
 */
import { GENRE_LABELS, SERIES, type Genre, type Localized } from '@drama/shared';

export type SeriesStatus = 'live' | 'scheduled' | 'draft';
export type MuxStatus = { kind: 'ready' } | { kind: 'transcoding'; pct: number } | { kind: 'failed' } | { kind: 'missing' };

export type AdminEpisode = { n: number; file: string | null; durationSec: number | null; mux: MuxStatus };

export type AdminSeries = {
  id: string;
  title: Localized;
  hook: Localized;
  genres: Genre[];
  posterColor: string;
  episodeCount: number;
  freeEpisodes: number;
  /** null = price not set yet (draft) */
  coinPrice: number | null;
  status: SeriesStatus;
  /** ISO date + time in IST, e.g. 2026-12-12 / 19:00 */
  publishDate: string;
  publishTime: string;
  featured: boolean;
  episodes: AdminEpisode[];
};

export type LedgerLine = {
  id: string;
  at: number;
  what: string;
  ref: string;
  by: string;
  delta: number;
};

export type AdminUser = {
  id: string;
  name: string;
  phone: string;
  joined: string;
  vip: string | null;
  unlocked: number;
  signIn: string;
  ledger: LedgerLine[];
};

export type ActivityEntry = { id: string; at: number; who: string; what: string };

// Readiness per series, matching the AdminList design (ready / total + status).
const SETUP: Record<string, { ready: number; status: SeriesStatus; price: number | null; date?: string }> = {
  'saas-ki-saazish': { ready: 48, status: 'live', price: 60 },
  'doosri-dulhan': { ready: 55, status: 'live', price: 60 },
  'pehli-barsaat': { ready: 40, status: 'live', price: 50 },
  'mehendi-ke-raaz': { ready: 57, status: 'scheduled', price: 60, date: '2026-12-12' },
  'zameen-ka-waaris': { ready: 0, status: 'draft', price: null },
  'chhoti-bahu': { ready: 12, status: 'draft', price: null },
  kangan: { ready: 36, status: 'live', price: 60 },
  pratishodh: { ready: 60, status: 'live', price: 60 },
};

function buildEpisodes(total: number, ready: number, seed: number): AdminEpisode[] {
  return Array.from({ length: total }, (_, i) => {
    const n = i + 1;
    const len = 60 + ((n * 7 + seed) % 30);
    if (n <= ready) return { n, file: `ep${String(n).padStart(2, '0')}.mp4`, durationSec: len, mux: { kind: 'ready' } };
    // A couple of in-flight uploads right after the ready ones, to show every Mux state.
    if (n === ready + 1 && ready > 0) return { n, file: `ep${String(n).padStart(2, '0')}.mp4`, durationSec: len, mux: { kind: 'transcoding', pct: 64 } };
    if (n === ready + 2 && ready > 0) return { n, file: `ep${String(n).padStart(2, '0')}.mp4`, durationSec: null, mux: { kind: 'failed' } };
    return { n, file: null, durationSec: null, mux: { kind: 'missing' } };
  });
}

export const INITIAL_SERIES: AdminSeries[] = SERIES.map((s, i) => {
  const setup = SETUP[s.id] ?? { ready: s.episodeCount, status: 'live' as const, price: s.coinPrice };
  return {
    id: s.id,
    title: s.title,
    hook: s.hook,
    genres: s.genres,
    posterColor: s.posterColor,
    episodeCount: s.episodeCount,
    freeEpisodes: s.freeEpisodes,
    coinPrice: setup.price,
    status: setup.status,
    publishDate: setup.date ?? '2026-11-20',
    publishTime: '19:00',
    featured: s.id === 'mehendi-ke-raaz',
    episodes: buildEpisodes(s.episodeCount, setup.ready, i),
  };
});

const day = (d: string, t: string) => new Date(`${d}T${t}:00+05:30`).getTime();

export const INITIAL_USER: AdminUser = {
  id: 'u_8f21c4',
  name: 'Sunita Sharma',
  phone: '+91 98765 43210',
  joined: '28 Nov 2026',
  vip: 'Monthly · renews 2 Jan',
  unlocked: 1,
  signIn: 'Phone · merged from guest device on 1 Dec 2026',
  ledger: [
    { id: 'l5', at: day('2026-12-02', '15:20'), what: 'Unlock · Mehendi Ke Raaz ep 11', ref: 'unlock_5c1e', by: 'App', delta: -60 },
    { id: 'l4', at: day('2026-12-02', '15:18'), what: 'Coin pack · 300', ref: 'GPA.3371-2210-9984', by: 'Google Play', delta: 300 },
    { id: 'l3', at: day('2026-12-02', '14:05'), what: 'Daily check-in · day 3', ref: 'checkin_d3', by: 'App', delta: 15 },
    { id: 'l2', at: day('2026-12-01', '21:40'), what: 'Rewarded ad', ref: 'applovin_7a90e', by: 'Ad network callback', delta: 10 },
    { id: 'l1', at: day('2026-11-28', '19:02'), what: 'Welcome bonus', ref: 'welcome_dev_41f', by: 'App', delta: 50 },
  ],
};

export const INITIAL_ACTIVITY: ActivityEntry[] = [
  { id: 'a3', at: day('2026-12-02', '11:10'), who: 'priya@ (content)', what: 'Scheduled “Mehendi Ke Raaz” for 12 Dec, 19:00 IST' },
  { id: 'a2', at: day('2026-12-01', '18:32'), who: 'priya@ (content)', what: 'Uploaded 12 episodes to “Chhoti Bahu”' },
  { id: 'a1', at: day('2026-11-30', '10:04'), who: 'support@', what: 'Granted 60 coins to u_31aa09 · Ticket #471' },
];

export const genreLabel = (g: Genre) => GENRE_LABELS[g].en;

export function formatWhen(at: number) {
  return new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
}

export function formatLength(sec: number | null) {
  if (sec == null) return '—';
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
