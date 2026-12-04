'use client';

/**
 * Admin API client (browser-side, client components only). Every page reads and writes through here; the API (apps/api) is the
 * source of truth. The token is a 12-hour admin JWT kept in this browser's localStorage.
 */
import type { Genre } from '@drama/shared';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

// Production fallback so the Railway admin service needs no extra env var.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'https://dramaapp-production-9d9d3bce.up.railway.app').replace(/\/$/, '');

const TOKEN_KEY = 'drama-admin-token';
const EMAIL_KEY = 'drama-admin-email';

// ---------- Types (snake_case rows as the API returns them) ----------

import type { MuxStatus, SeriesStatus } from './format';
export type { MuxStatus, SeriesStatus } from './format';
export { formatLength, formatWhen, fromIst, toIst } from './format';

export type SeriesRow = {
  id: string;
  title_en: string;
  title_hi: string;
  hook_en: string;
  hook_hi: string;
  genres: Genre[];
  free_episodes: number;
  coin_price: number;
  poster_color: string;
  poster_url: string | null;
  status: SeriesStatus;
  publish_at: string | null;
  featured: boolean;
  is_new: boolean;
  episode_count: number;
  ready_count?: number;
};

export type EpisodeRow = {
  id: string;
  number: number;
  title_en: string;
  title_hi: string;
  duration_sec: number;
  mux_status: MuxStatus;
  mux_asset_id: string | null;
  video_url: string | null;
};

export type UserRow = { id: string; kind: 'guest' | 'member'; name: string | null; phone: string | null; created_at: string; balance: number };

export type LedgerRow = { id: string; delta: number; reason: string; ref: string | null; actor: string; note: string | null; created_at: string };

export type UserDetail = {
  user: { id: string; kind: 'guest' | 'member'; name: string | null; phone: string | null; lang: string; created_at: string };
  wallet: { balance: number; vipPlan: string | null; vipRenewsAt: string | null; unlocked: string[]; adsToday: number; adsPerDay: number };
  ledger: LedgerRow[];
};

export type AuditRow = { id: string; actor: string; action: string; target: string | null; detail: Record<string, unknown>; created_at: string };

export type SeriesInput = Partial<Pick<SeriesRow, 'title_en' | 'title_hi' | 'hook_en' | 'hook_hi' | 'genres' | 'free_episodes' | 'coin_price' | 'status' | 'publish_at' | 'featured' | 'poster_color' | 'is_new'>>;

// ---------- Session ----------

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export const session = {
  token: () => (typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_KEY)),
  email: () => (typeof window === 'undefined' ? null : window.localStorage.getItem(EMAIL_KEY)),
  set(token: string, email: string) {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(EMAIL_KEY, email);
    notify();
  },
  clear() {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(EMAIL_KEY);
    notify();
  },
};

/** Current token: `undefined` while hydrating (server/first render), `null` when signed out. */
export function useSession(): { token: string | null | undefined; email: string | null } {
  const token = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener('storage', cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener('storage', cb);
      };
    },
    () => session.token(),
    () => undefined,
  );
  return { token, email: token ? session.email() : null };
}

// ---------- Requests ----------

export class ApiError extends Error {
  constructor(public code: string, public status: number) {
    super(code);
  }
}

const MESSAGES: Record<string, string> = {
  INSUFFICIENT_COINS: "Can't remove more coins than the user has.",
  BAD_LOGIN: 'Wrong email or password.',
  BAD_REQUEST: 'Some fields are missing or invalid.',
  NOT_FOUND: 'Not found.',
  HAS_UNLOCKS: 'Viewers have already unlocked this episode, so it can’t be deleted. Upload a new video to replace it instead.',
  TOO_LARGE: 'The file is larger than 1 GB.',
  NOT_A_VIDEO: 'That file is not a video.',
  EMPTY: 'The file is empty.',
  DISK_FULL: 'Server storage is full. Delete old episodes or use smaller files.',
  CANCELLED: 'Upload cancelled.',
  NETWORK: "Can't reach the server. Check your connection and try again.",
  SERVER_ERROR: 'Server error. Please try again.',
};
export const errorText = (e: unknown) => (e instanceof ApiError ? MESSAGES[e.code] ?? e.code : 'Something went wrong.');

export async function api<T>(path: string, opts: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const token = opts.auth === false ? null : session.token();
  let res: Response;
  try {
    res = await fetch(`${API_URL}/v1${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers: {
        ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('NETWORK', 0);
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    // Expired or missing admin token: back to the login page (but not for the login call itself).
    if (res.status === 401 && opts.auth !== false) {
      session.clear();
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    throw new ApiError(data.error ?? (res.status === 401 ? 'UNAUTHORIZED' : 'SERVER_ERROR'), res.status);
  }
  return data as T;
}

/** Load data for a page; `reload()` refetches after a change. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(!!path);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return;
    let alive = true;
    setLoading(true);
    api<T>(path)
      .then((d) => {
        if (alive) {
          setData(d);
          setError(null);
        }
      })
      .catch((e) => alive && setError(e))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}

// ---------- Episode video upload ----------

export type UploadHandle = { promise: Promise<EpisodeRow>; cancel: () => void };

/**
 * PUT the raw file to the API with upload progress (fetch has no upload progress, so XHR).
 * The API streams it to disk and creates/updates the episode row.
 */
export function uploadEpisodeVideo(
  seriesId: string,
  n: number,
  file: File,
  meta: { duration?: number; title_en?: string },
  onProgress: (fraction: number) => void,
): UploadHandle {
  const xhr = new XMLHttpRequest();
  const q = new URLSearchParams();
  if (meta.duration) q.set('duration', String(Math.round(meta.duration)));
  if (meta.title_en) q.set('title_en', meta.title_en);
  const promise = new Promise<EpisodeRow>((resolve, reject) => {
    xhr.open('PUT', `${API_URL}/v1/admin/series/${encodeURIComponent(seriesId)}/episodes/${n}/video?${q}`);
    const token = session.token();
    if (token) xhr.setRequestHeader('authorization', `Bearer ${token}`);
    xhr.setRequestHeader('content-type', file.type || 'video/mp4');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let data: { error?: string; episode?: EpisodeRow } = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && data.episode) return resolve(data.episode);
      if (xhr.status === 401) {
        session.clear();
        window.location.assign('/login');
      }
      reject(new ApiError(data.error ?? (xhr.status === 413 ? 'TOO_LARGE' : 'SERVER_ERROR'), xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('NETWORK', 0));
    xhr.onabort = () => reject(new ApiError('CANCELLED', 0));
    xhr.send(file);
  });
  return { promise, cancel: () => xhr.abort() };
}
