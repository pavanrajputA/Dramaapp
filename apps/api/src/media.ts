/**
 * Episode video storage on the API server's disk (until Mux is connected).
 *
 * Swap point: `storeEpisodeVideo` / `removeStoredFile` / `mediaRoutes` are the only places that
 * know where files live. Mux would replace them with a direct upload + asset webhook.
 *
 * Production (Railway): mount a VOLUME at UPLOAD_DIR. The container's own disk is wiped on every
 * redeploy, so without a volume every uploaded video disappears.
 *
 * Security note: these URLs are public but unguessable, and the API only hands an episode's URL
 * to viewers allowed to watch it (GET /v1/series/:id). Production should move locked episodes
 * to signed, short-lived URLs (Mux signed playback).
 */
import { randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat, statfs } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import type { Context } from 'hono';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

export const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', 'uploads'));
export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES) || 1024 ** 3; // 1 GB

const TYPES: Record<string, string> = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm' };

export class UploadTooLarge extends Error {}
/** The disk (Railway volume) has no room left for the file. */
export class DiskFull extends Error {}

/** Free and total bytes on the disk that holds UPLOAD_DIR. */
export async function storageSpace() {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const s = await statfs(UPLOAD_DIR);
  return { freeBytes: s.bavail * s.bsize, totalBytes: s.blocks * s.bsize };
}

/** Base URL clients should use for /media links (Railway sits behind an https proxy). */
export function publicBaseUrl(c: Context) {
  if (process.env.PUBLIC_API_URL) return process.env.PUBLIC_API_URL.replace(/\/$/, '');
  const url = new URL(c.req.url);
  const proto = c.req.header('x-forwarded-proto')?.split(',')[0].trim() || url.protocol.replace(':', '');
  const host = c.req.header('x-forwarded-host')?.split(',')[0].trim() || c.req.header('host') || url.host;
  return `${proto}://${host}`;
}

const safeSegment = (s: string) => s.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 80) || 'x';

/** Streams the request body to disk (never buffered in memory). Returns the path relative to UPLOAD_DIR. */
export async function storeEpisodeVideo(body: ReadableStream<Uint8Array>, seriesId: string, n: number, contentType = '') {
  const ext = contentType.includes('quicktime') ? '.mov' : contentType.includes('webm') ? '.webm' : '.mp4';
  const rel = `${safeSegment(seriesId)}/ep${n}-${randomBytes(6).toString('hex')}${ext}`;
  const abs = join(UPLOAD_DIR, rel);
  const tmp = `${abs}.part`;
  await mkdir(dirname(abs), { recursive: true });
  let bytes = 0;
  const counter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      bytes += chunk.length;
      if (bytes > MAX_UPLOAD_BYTES) cb(new UploadTooLarge());
      else cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(body as import('node:stream/web').ReadableStream), counter, createWriteStream(tmp));
    if (bytes === 0) throw new Error('EMPTY');
    await rename(tmp, abs);
  } catch (e) {
    await rm(tmp, { force: true });
    if ((e as NodeJS.ErrnoException)?.code === 'ENOSPC') throw new DiskFull();
    throw e;
  }
  return { rel, bytes };
}

/** Deletes a file previously stored here (ignores URLs that point elsewhere, e.g. demo videos). */
export async function removeStoredFile(videoUrl: string | null | undefined) {
  if (!videoUrl) return;
  const i = videoUrl.indexOf('/media/');
  if (i < 0) return;
  const abs = resolveInside(decodeURIComponent(videoUrl.slice(i + '/media/'.length).split('?')[0]));
  if (abs) await rm(abs, { force: true });
}

function resolveInside(rel: string) {
  const abs = resolve(UPLOAD_DIR, rel);
  const r = relative(UPLOAD_DIR, abs);
  if (!r || r.startsWith('..') || r.includes(`..${sep}`) || resolve(r) === r) return null;
  return abs;
}

/** GET/HEAD /media/* with HTTP Range support (AVPlayer and ExoPlayer need 206 responses). */
export const mediaRoutes = new Hono();
mediaRoutes.use('*', cors({ origin: '*', allowMethods: ['GET', 'HEAD'], exposeHeaders: ['Content-Length', 'Content-Range', 'Accept-Ranges'] }));
mediaRoutes.on(['GET', 'HEAD'], '/*', async (c) => {
  const rel = decodeURIComponent(c.req.path.replace(/^\/media\//, ''));
  const abs = resolveInside(rel);
  if (!abs || rel.endsWith('.part')) return c.json({ error: 'NOT_FOUND' }, 404);
  const st = await stat(abs).catch(() => null);
  if (!st?.isFile()) return c.json({ error: 'NOT_FOUND' }, 404);

  const size = st.size;
  const headers: Record<string, string> = {
    'Content-Type': TYPES[extname(abs).toLowerCase()] ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    // File names are unique per upload, so they never change.
    'Cache-Control': 'public, max-age=31536000, immutable',
  };

  let start = 0, end = size - 1, status: 200 | 206 = 200;
  const range = c.req.header('range');
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!m || (m[1] === '' && m[2] === '')) return c.body(null, 416, { ...headers, 'Content-Range': `bytes */${size}` });
    if (m[1] === '') {
      start = Math.max(0, size - Number(m[2])); // suffix range: last N bytes
    } else {
      start = Number(m[1]);
      end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
    }
    if (start > end || start >= size) return c.body(null, 416, { ...headers, 'Content-Range': `bytes */${size}` });
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['Content-Length'] = String(end - start + 1);
  if (c.req.method === 'HEAD') return c.body(null, status, headers);
  const stream = Readable.toWeb(createReadStream(abs, { start, end })) as ReadableStream;
  return c.body(stream, status, headers);
});
