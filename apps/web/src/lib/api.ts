'use client';

/** Thin client for apps/api. Production URL is the fallback so Railway needs no extra variable. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'https://dramaapp-production-9d9d3bce.up.railway.app').replace(/\/$/, '');
const TOKEN_KEY = 'drama-web-token';

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export const getToken = () => (typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string | null) => (t ? window.localStorage.setItem(TOKEN_KEY, t) : window.localStorage.removeItem(TOKEN_KEY));

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const token = opts.auth === false ? null : getToken();
  const res = await fetch(`${API_URL}/v1${path}`, {
    method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? 'SERVER_ERROR');
  return data as T;
}
