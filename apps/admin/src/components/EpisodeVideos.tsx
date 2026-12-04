'use client';

/**
 * Episode videos for one series: pick or drop files → review (episode number, length) → upload
 * one at a time with progress → table with Play / Delete. Files are stored by the API server.
 */
import { useEffect, useRef, useState } from 'react';
import { api, errorText, formatLength, uploadEpisodeVideo, useApi, type EpisodeRow, type UploadHandle } from '@/lib/api';
import { btnPrimary, btnSecondary, Card, MuxBadge, Notice, td, th } from './ui';

type Item = {
  key: string;
  file: File;
  n: number;
  duration: number | null;
  state: 'review' | 'waiting' | 'uploading' | 'done' | 'failed';
  progress: number;
  error?: string;
};

/** ep01.mp4 → 1, episode-12.mp4 → 12, 7.mp4 → 7; the last number in the name wins. */
export function episodeNumberFromName(name: string) {
  const base = name.replace(/\.[^.]+$/, '');
  const m = base.match(/(\d{1,3})(?!.*\d)/);
  const n = m ? Number(m[1]) : NaN;
  return n >= 1 && n <= 500 ? n : null;
}

const mb = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`);

function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (d: number | null) => {
      URL.revokeObjectURL(url);
      resolve(d);
    };
    v.preload = 'metadata';
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? Math.round(v.duration) : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 8000);
    v.src = url;
  });
}

export function EpisodeVideos({ seriesId, ensureSeries, episodes, freeEpisodes, coinPrice, onChanged }: {
  seriesId: string | null;
  /** Saves a new series as a draft; resolves to its id, or null if it couldn't be saved. */
  ensureSeries: () => Promise<string | null>;
  episodes: EpisodeRow[];
  freeEpisodes: number;
  coinPrice: number;
  onChanged: () => void;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error' | 'muted'; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const current = useRef<UploadHandle | null>(null);
  const stop = useRef(false);

  // Free space on the server (the Railway volume is small for now), refreshed after every change.
  const storage = useApi<{ freeBytes: number; totalBytes: number }>('/admin/storage');
  const refreshStorage = storage.reload;

  const byNumber = new Map(episodes.map((e) => [e.number, e]));
  const ready = episodes.filter((e) => e.mux_status === 'ready').length;

  // Don't let the admin close the tab in the middle of an upload.
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [running]);

  const addFiles = async (list: FileList | File[]) => {
    setMsg(null);
    const files = Array.from(list).filter((f) => f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm)$/i.test(f.name));
    if (!files.length) return setMsg({ tone: 'error', text: 'Choose video files (MP4, MOV or WebM).' });
    const taken = new Set([...episodes.map((e) => e.number), ...items.map((i) => i.n)]);
    let next = Math.max(0, ...taken) + 1;
    const added: Item[] = files
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .map((file) => {
        let n = episodeNumberFromName(file.name);
        if (n === null) n = next++;
        return { key: `${file.name}-${file.size}-${Math.random()}`, file, n, duration: null, state: 'review', progress: 0 };
      });
    setItems((prev) => [...prev, ...added]);
    for (const it of added) {
      const d = await readDuration(it.file);
      setItems((prev) => prev.map((p) => (p.key === it.key ? { ...p, duration: d } : p)));
    }
  };

  const patch = (key: string, p: Partial<Item>) => setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const uploadAll = async () => {
    const queue = items.filter((i) => i.state === 'review' || i.state === 'failed' || i.state === 'waiting');
    const nums = queue.map((i) => i.n);
    if (new Set(nums).size !== nums.length) return setMsg({ tone: 'error', text: 'Two files have the same episode number. Fix the numbers first.' });
    const need = queue.reduce((sum, i) => sum + i.file.size, 0);
    const free = storage.data?.freeBytes;
    if (free != null && need > free) {
      return setMsg({ tone: 'error', text: `Not enough space on the server: these videos need ${mb(need)}, only ${mb(free)} is free. Remove some files or use smaller ones.` });
    }
    setMsg(null);
    setRunning(true);
    const sid = seriesId ?? (await ensureSeries());
    if (!sid) {
      setRunning(false);
      return setMsg({ tone: 'error', text: 'The series isn’t saved yet – fix what the message at the top asks for, then upload again.' });
    }
    stop.current = false;
    queue.forEach((i) => patch(i.key, { state: 'waiting', progress: 0, error: undefined }));
    let ok = 0, failed = 0;
    for (const it of queue) {
      if (stop.current) break;
      patch(it.key, { state: 'uploading', progress: 0 });
      const h = uploadEpisodeVideo(sid, it.n, it.file, { duration: it.duration ?? undefined }, (f) => patch(it.key, { progress: f }));
      current.current = h;
      try {
        await h.promise;
        patch(it.key, { state: 'done', progress: 1 });
        ok++;
        onChanged();
      } catch (e) {
        patch(it.key, { state: 'failed', error: errorText(e) });
        failed++;
      }
    }
    current.current = null;
    setRunning(false);
    refreshStorage();
    if (stop.current) setMsg({ tone: 'muted', text: `Stopped. ${ok} uploaded.` });
    else setMsg(failed ? { tone: 'error', text: `${ok} uploaded, ${failed} failed – use Retry.` } : { tone: 'ok', text: `${ok} video${ok === 1 ? '' : 's'} uploaded.` });
  };

  const cancel = () => {
    stop.current = true;
    current.current?.cancel();
  };

  const retry = (key: string) => {
    patch(key, { state: 'review', error: undefined, progress: 0 });
  };

  const remove = async (e: EpisodeRow) => {
    if (!seriesId) return;
    if (!window.confirm(`Delete episode ${e.number} and its video? This can't be undone.`)) return;
    try {
      await api(`/admin/series/${encodeURIComponent(seriesId)}/episodes/${e.number}`, { method: 'DELETE' });
      setMsg({ tone: 'ok', text: `Episode ${e.number} deleted.` });
      onChanged();
      refreshStorage();
    } catch (err) {
      setMsg({ tone: 'error', text: errorText(err) });
    }
  };

  const pending = items.filter((i) => i.state !== 'done');
  const canUpload = !running && pending.length > 0;

  return (
    <Card
      title={<>Episodes <span className="font-medium text-muted">· {episodes.length} files · {ready} ready</span></>}
      aside={
        <span className="text-sm text-muted">
          {storage.data ? `Server space: ${mb(storage.data.freeBytes)} free of ${mb(storage.data.totalBytes)}` : 'Videos are stored on the server'}
        </span>
      }
    >
      <>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (!running) void addFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center gap-3 rounded-[14px] border-2 border-dashed p-[22px] text-center text-[15px] text-muted-2 ${dragOver ? 'border-accent bg-[#FBEFF4]' : 'border-field bg-[#FAF9FB]'}`}
        >
          <p>
            <b className="text-ink">Drop episode videos here</b> · name them in order (ep01.mp4, ep02.mp4 …) and the episode numbers fill in by themselves
          </p>
          <input
            ref={fileInput}
            id="episode-files"
            type="file"
            accept="video/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) void addFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button type="button" className={btnSecondary} disabled={running} onClick={() => fileInput.current?.click()}>
            Choose videos
          </button>
          <span className="text-[13px] text-muted">
            MP4 recommended · up to 1 GB each{!seriesId && ' · uploading saves this series as a draft first (titles needed)'}
          </span>
        </div>

        {items.length > 0 && (
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2" aria-label="Videos to upload">
              {items.map((it) => {
                const existing = byNumber.get(it.n);
                return (
                  <li key={it.key} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-3">
                    <div className="min-w-[200px] flex-1">
                      <p className="truncate font-semibold" title={it.file.name}>{it.file.name}</p>
                      <p className="text-[13px] text-muted">
                        {mb(it.file.size)} · {it.duration != null ? formatLength(it.duration) : 'reading length…'}
                        {existing?.video_url && it.state === 'review' && <span className="ml-1 font-semibold text-[#7A4A00]">· replaces the current video of episode {it.n}</span>}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      Episode
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={it.n}
                        disabled={it.state !== 'review' && it.state !== 'failed'}
                        onChange={(e) => patch(it.key, { n: Math.min(500, Math.max(1, Math.floor(Number(e.target.value) || 1))) })}
                        className="h-11 w-20 rounded-[10px] border border-field px-2 text-center"
                      />
                    </label>
                    <div className="flex min-w-[170px] flex-col gap-1">
                      <span className={`text-sm font-semibold ${it.state === 'failed' ? 'text-[#9E1F2F]' : it.state === 'done' ? 'text-[#11613A]' : 'text-muted-2'}`} aria-live="polite">
                        {it.state === 'review' && 'Ready to upload'}
                        {it.state === 'waiting' && 'Waiting'}
                        {it.state === 'uploading' && `Uploading ${Math.round(it.progress * 100)}%`}
                        {it.state === 'done' && 'Done'}
                        {it.state === 'failed' && `Failed · ${it.error ?? ''}`}
                      </span>
                      {(it.state === 'uploading' || it.state === 'done') && (
                        <span className="h-1.5 rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(it.progress * 100)}>
                          <span className={`block h-1.5 rounded-full ${it.state === 'done' ? 'bg-[#11613A]' : 'bg-accent'}`} style={{ width: `${Math.round(it.progress * 100)}%` }} />
                        </span>
                      )}
                    </div>
                    {it.state === 'failed' && (
                      <button type="button" className={btnSecondary} onClick={() => retry(it.key)}>Retry</button>
                    )}
                    {(it.state === 'review' || it.state === 'failed' || it.state === 'done') && !running && (
                      <button type="button" className="h-11 rounded-[10px] px-3 text-sm font-semibold text-muted hover:text-ink" onClick={() => setItems((p) => p.filter((x) => x.key !== it.key))}>
                        {it.state === 'done' ? 'Clear' : 'Remove'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className={btnPrimary} disabled={!canUpload} onClick={() => void uploadAll()}>
                {running ? 'Uploading…' : `${seriesId ? '' : 'Save draft & '}Upload ${pending.length} video${pending.length === 1 ? '' : 's'}`}
              </button>
              {running && <button type="button" className={btnSecondary} onClick={cancel}>Cancel</button>}
            </div>
          </div>
        )}

        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

        {episodes.length > 0 ? (
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full min-w-[720px] border-collapse text-[15px]">
              <caption className="sr-only">Episodes</caption>
              <thead className="sticky top-0 bg-card">
                <tr>
                  <th scope="col" className={th}>#</th>
                  <th scope="col" className={th}>Title</th>
                  <th scope="col" className={th}>Length</th>
                  <th scope="col" className={th}>Access</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {episodes.map((e) => (
                  <tr key={e.id}>
                    <td className={`${td} font-bold`}>{e.number}</td>
                    <td className={td}>{e.title_en || <span className="text-muted">—</span>}</td>
                    <td className={`${td} text-muted-2`}>{formatLength(e.duration_sec)}</td>
                    <td className={td}>{e.number <= freeEpisodes ? 'Free' : `${coinPrice || '—'} coins`}</td>
                    <td className={td}><MuxBadge status={e.mux_status} /></td>
                    <td className={`${td} whitespace-nowrap text-right`}>
                      {e.video_url && (
                        <a href={e.video_url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center px-2 text-sm font-bold">
                          Play<span className="sr-only"> episode {e.number}</span>
                        </a>
                      )}
                      <button type="button" onClick={() => void remove(e)} className="inline-flex h-11 items-center px-2 text-sm font-semibold text-[#9E1F2F] hover:underline">
                        Delete<span className="sr-only"> episode {e.number}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">No episodes yet.</p>
        )}
      </>
    </Card>
  );
}
