'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { bundlePrice, ECONOMY, GENRE_LABELS, type Genre, type Series } from '@drama/shared';
import {
  api, errorText, fromIst, toIst, useApi,
  type EpisodeRow, type SeriesInput, type SeriesRow, type SeriesStatus,
} from '@/lib/api';
import { EpisodeVideos } from './EpisodeVideos';
import { btnPrimary, btnSecondary, Card, input, Notice, PageTitle, StatusBadge } from './ui';

const ALL_GENRES = Object.keys(GENRE_LABELS) as Genre[];
// Placeholder poster colours until real artwork is uploaded.
const POSTER_COLORS = ['#4A1C34', '#1F3A4A', '#3A1F4D', '#2D3A1F', '#4D2E1A', '#1A2E4D'];

type FormState = {
  title_en: string; title_hi: string; hook_en: string; hook_hi: string; genres: Genre[];
  free_episodes: number; coin_price: number; poster_color: string; featured: boolean;
  status: SeriesStatus; date: string; time: string;
};

const fromRow = (s: SeriesRow): FormState => ({
  title_en: s.title_en, title_hi: s.title_hi, hook_en: s.hook_en, hook_hi: s.hook_hi, genres: s.genres ?? [],
  free_episodes: s.free_episodes, coin_price: s.coin_price, poster_color: s.poster_color, featured: s.featured,
  status: s.status, ...toIst(s.publish_at),
});

const BLANK: FormState = {
  title_en: '', title_hi: '', hook_en: '', hook_hi: '', genres: [], free_episodes: ECONOMY.bundleSize, coin_price: 60,
  poster_color: POSTER_COLORS[0], featured: false, status: 'draft', date: '', time: '19:00',
};

type Msg = { tone: 'ok' | 'error' | 'muted'; text: string };
type SaveFn = (action: 'draft' | 'schedule' | 'live') => Promise<string | null>;

export function SeriesEditor({ id }: { id: string }) {
  // Creating a series swaps the URL with history.replaceState, so videos picked before saving keep
  // uploading on the same page. Any other URL change that reuses this page (back/forward, the
  // "New series" link) re-mounts the editor for the series the URL names, so it never shows stale data.
  const pathname = usePathname();
  const [view, setView] = useState({ key: 0, id });
  const [ownUrl, setOwnUrl] = useState<string | null>(null);
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    if (pathname !== ownUrl) {
      setOwnUrl(null);
      const m = pathname.match(/\/series\/([^/]+)$/);
      if (m) setView((v) => ({ key: v.key + 1, id: decodeURIComponent(m[1]) }));
    }
  }
  return <Editor key={view.key} id={view.id} onOwnUrl={setOwnUrl} />;
}

function Editor({ id, onOwnUrl }: { id: string; onOwnUrl: (path: string) => void }) {
  const isNew = id === 'new';
  // Set once a new series has been saved; this page then behaves like that series' page.
  const [createdId, setCreatedId] = useState<string | null>(null);
  const seriesId = isNew ? createdId : id;
  // Kept here (not in Form) so it survives the Form re-mount after a save reloads the data.
  const [msg, setMsg] = useState<Msg | null>(null);
  const saveRef = useRef<SaveFn | null>(null);
  const { data, error, loading, reload } = useApi<{ series: SeriesRow; episodes: EpisodeRow[] }>(seriesId ? `/admin/series/${encodeURIComponent(seriesId)}` : null);

  const onCreated = (newId: string, done: Msg) => {
    setCreatedId(newId);
    setMsg(done);
    const path = `/series/${encodeURIComponent(newId)}`;
    onOwnUrl(path);
    window.history.replaceState(null, '', path);
  };

  const back = <Link href="/" className="text-sm font-semibold text-accent hover:text-accent-dark">← All series</Link>;
  if (!isNew && error) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Notice tone="error">{errorText(error) === 'Not found.' ? 'This series does not exist.' : `Couldn't load the series: ${errorText(error)}`}</Notice>
      </div>
    );
  }
  // Only the first load shows a placeholder; later reloads keep the page (and any upload queue) mounted.
  if (!isNew && !data) return <p className="text-muted">{loading ? 'Loading series…' : ''}</p>;

  // Re-mount the form whenever fresh data arrives from the server.
  return (
    <div className="flex flex-col gap-5">
    <Form
      key={data ? JSON.stringify(data.series) : 'new'}
      id={seriesId}
      initial={data ? fromRow(data.series) : BLANK}
      onSaved={reload}
      onCreated={onCreated}
      saveRef={saveRef}
      back={back}
      msg={msg}
      setMsg={setMsg}
    />
    {/* Outside the re-keyed Form so an upload in progress survives the reload after each file. */}
    <EpisodeVideos
      seriesId={seriesId}
      ensureSeries={() => saveRef.current?.('draft') ?? Promise.resolve(null)}
      episodes={data?.episodes ?? []}
      freeEpisodes={data?.series.free_episodes ?? BLANK.free_episodes}
      coinPrice={data?.series.coin_price ?? BLANK.coin_price}
      onChanged={reload}
    />
    </div>
  );
}

function Form({ id, initial, onSaved, onCreated, saveRef, back, msg, setMsg }: {
  id: string | null; initial: FormState; onSaved: () => void; onCreated: (id: string, done: Msg) => void;
  saveRef: React.RefObject<SaveFn | null>; back: React.ReactNode;
  msg: Msg | null; setMsg: (m: Msg | null) => void;
}) {
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const fid = useId();
  const f = (k: string) => `${fid}-${k}`;

  const bundle = s.coin_price ? bundlePrice({ coinPrice: s.coin_price } as Series) : null;

  /** Saves the form; resolves to the series id, or null when it wasn't saved (the reason is shown). */
  const save: SaveFn = async (action) => {
    const missing = [
      !s.title_en.trim() && 'English title',
      !s.title_hi.trim() && 'Hindi title',
      action !== 'draft' && !s.coin_price && 'coins per locked episode',
      action === 'schedule' && !s.date && 'publish date',
    ].filter(Boolean) as string[];
    if (missing.length) {
      setMsg({ tone: 'error', text: `Please add: ${missing.join(', ')}.` });
      return null;
    }
    const status: SeriesStatus = action === 'draft' ? 'draft' : action === 'schedule' ? 'scheduled' : 'live';
    let publish_at: string | null = s.date ? fromIst(s.date, s.time) : null;
    if (action === 'schedule' && publish_at && new Date(publish_at).getTime() < Date.now()) {
      setMsg({ tone: 'error', text: 'The publish time is in the past. Pick a future time or use “Publish now”.' });
      return null;
    }
    // Going live records the publish moment; saving an already-live series keeps its original date.
    if (action === 'live' && (initial.status !== 'live' || !publish_at)) publish_at = new Date().toISOString();

    const body: SeriesInput = {
      title_en: s.title_en.trim(), title_hi: s.title_hi.trim(), hook_en: s.hook_en.trim(), hook_hi: s.hook_hi.trim(),
      genres: s.genres, free_episodes: s.free_episodes, coin_price: s.coin_price, featured: s.featured,
      poster_color: s.poster_color, status, publish_at,
    };
    setBusy(true);
    setMsg(null);
    const done: Msg = {
      tone: 'ok',
      text: status === 'draft' ? 'Draft saved.' : status === 'live' ? 'Published – the series is live in the app.' : `Scheduled for ${s.date}, ${s.time} IST.`,
    };
    try {
      if (id) {
        await api(`/admin/series/${encodeURIComponent(id)}`, { method: 'PUT', body });
        setS((x) => ({ ...x, status }));
        setMsg(done);
        onSaved();
        return id;
      }
      const { series } = await api<{ series: SeriesRow }>('/admin/series', { body });
      setS((x) => ({ ...x, status }));
      onCreated(series.id, { ...done, text: status === 'draft' ? 'Series created as a draft.' : done.text });
      return series.id;
    } catch (e) {
      setMsg({ tone: 'error', text: `Not saved: ${errorText(e)}` });
      return null;
    } finally {
      setBusy(false);
    }
  };

  // The episode uploader saves a brand-new series as a draft before its first upload.
  useEffect(() => {
    saveRef.current = save;
  });

  const toggleGenre = (g: Genre) =>
    setS((x) => ({ ...x, genres: x.genres.includes(g) ? x.genres.filter((y) => y !== g) : [...x.genres, g] }));

  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        back={back}
        actions={
          <>
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => save('draft')}>Save draft</button>
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => save('schedule')}>Schedule publish</button>
            <button type="button" className={btnPrimary} disabled={busy} onClick={() => save('live')}>{initial.status === 'live' ? 'Save (live)' : 'Publish now'}</button>
          </>
        }
      >
        <span className="mr-2.5">{s.title_en || 'New series'}</span>
        <span className="align-middle"><StatusBadge status={s.status} publishAt={s.date ? fromIst(s.date, s.time) : null} /></span>
      </PageTitle>

      <div aria-live="polite">{msg && <Notice tone={msg.tone}>{msg.text}</Notice>}</div>

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(320px,1fr))]">
        <Card title="Series details">
          <div className="grid gap-3 sm:grid-cols-2">
            <label htmlFor={f('ten')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Title (English)
              <input id={f('ten')} className={input} value={s.title_en} onChange={(e) => setS({ ...s, title_en: e.target.value })} />
            </label>
            <label htmlFor={f('thi')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Title (Hindi)
              <input id={f('thi')} lang="hi" className={input} value={s.title_hi} onChange={(e) => setS({ ...s, title_hi: e.target.value })} />
            </label>
          </div>
          <label htmlFor={f('hen')} className="flex flex-col gap-1.5 text-sm font-semibold">
            Hook, one line (English)
            <textarea id={f('hen')} rows={2} className={`${input} py-2.5`} value={s.hook_en} onChange={(e) => setS({ ...s, hook_en: e.target.value })} />
          </label>
          <label htmlFor={f('hhi')} className="flex flex-col gap-1.5 text-sm font-semibold">
            Hook, one line (Hindi)
            <textarea id={f('hhi')} lang="hi" rows={2} className={`${input} py-2.5`} value={s.hook_hi} onChange={(e) => setS({ ...s, hook_hi: e.target.value })} />
          </label>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">Tags</legend>
            <div className="flex flex-wrap gap-2">
              {ALL_GENRES.map((g) => {
                const on = s.genres.includes(g);
                return (
                  <button key={g} type="button" aria-pressed={on} onClick={() => toggleGenre(g)}
                    className={`min-h-11 rounded-full px-4 text-sm font-semibold ${on ? 'bg-ink text-white' : 'border border-field bg-white text-ink'}`}>
                    {GENRE_LABELS[g].en}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">Poster colour (placeholder until artwork is uploaded)</legend>
            <div className="flex flex-wrap items-center gap-2">
              {POSTER_COLORS.map((c) => (
                <button key={c} type="button" aria-pressed={s.poster_color === c} aria-label={`Colour ${c}`} onClick={() => setS({ ...s, poster_color: c })}
                  className={`h-11 w-11 rounded-[10px] ${s.poster_color === c ? 'ring-[3px] ring-accent ring-offset-2' : ''}`} style={{ background: c }} />
              ))}
              <button type="button" className={btnSecondary} onClick={() => setMsg({ tone: 'muted', text: 'Poster image upload connects to storage next.' })}>
                Upload poster
              </button>
            </div>
          </fieldset>
        </Card>

        <Card title="Pricing & schedule">
          <div className="grid grid-cols-2 gap-3">
            <label htmlFor={f('free')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Free episodes
              <input id={f('free')} type="number" min={0} className={input} value={s.free_episodes}
                onChange={(e) => setS({ ...s, free_episodes: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
            </label>
            <label htmlFor={f('price')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Coins per locked episode
              <input id={f('price')} type="number" min={0} className={input} value={s.coin_price}
                onChange={(e) => setS({ ...s, coin_price: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
            </label>
          </div>
          <p className="rounded-[10px] bg-page px-3 py-2.5 text-sm text-muted-2">
            “Unlock next {ECONOMY.bundleSize}” = {bundle != null ? `${bundle} coins` : '—'} ({Math.round(ECONOMY.bundleDiscount * 100)}% off, set app-wide)
          </p>
          <div className="grid grid-cols-2 gap-3">
            <label htmlFor={f('date')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Publish date
              <input id={f('date')} type="date" className={input} value={s.date} onChange={(e) => setS({ ...s, date: e.target.value })} />
            </label>
            <label htmlFor={f('time')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Time (IST)
              <input id={f('time')} type="time" className={input} value={s.time} onChange={(e) => setS({ ...s, time: e.target.value })} />
            </label>
          </div>
          <label htmlFor={f('feat')} className="flex min-h-11 items-center gap-2.5 text-[15px]">
            <input id={f('feat')} type="checkbox" className="h-[18px] w-[18px] accent-accent" checked={s.featured}
              onChange={(e) => setS({ ...s, featured: e.target.checked })} />
            Feature on first launch (episode 1 autoplays)
          </label>
          <p className="text-[13px] text-muted">
            Live series show in the app right away. Scheduled series stay hidden until the publish date and time (IST), then appear in the app by themselves.
          </p>
        </Card>
      </div>

    </div>
  );
}
