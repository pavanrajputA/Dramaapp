'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { bundlePrice, ECONOMY, GENRE_LABELS, type Genre, type Series } from '@drama/shared';
import {
  api, errorText, formatLength, fromIst, toIst, useApi,
  type EpisodeRow, type SeriesInput, type SeriesRow, type SeriesStatus,
} from '@/lib/api';
import { btnPrimary, btnSecondary, Card, input, MuxBadge, Notice, PageTitle, StatusBadge, td, th } from './ui';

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
// Survives the navigation from /series/new to the created series' page.
let flash: Msg | null = null;

export function SeriesEditor({ id }: { id: string }) {
  const isNew = id === 'new';
  // Kept here (not in Form) so it survives the Form re-mount after a save reloads the data.
  const [msg, setMsg] = useState<Msg | null>(() => {
    const m = flash;
    flash = null;
    return m;
  });
  const { data, error, loading, reload } = useApi<{ series: SeriesRow; episodes: EpisodeRow[] }>(isNew ? null : `/admin/series/${encodeURIComponent(id)}`);

  const back = <Link href="/" className="text-sm font-semibold text-accent hover:text-accent-dark">← All series</Link>;
  if (!isNew && error) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Notice tone="error">{errorText(error) === 'Not found.' ? 'This series does not exist.' : `Couldn't load the series: ${errorText(error)}`}</Notice>
      </div>
    );
  }
  if (!isNew && (loading || !data)) return <p className="text-muted">Loading series…</p>;

  // Re-mount the form whenever fresh data arrives from the server.
  return (
    <Form
      key={isNew ? 'new' : JSON.stringify(data!.series)}
      id={isNew ? null : data!.series.id}
      initial={isNew ? BLANK : fromRow(data!.series)}
      episodes={isNew ? [] : data!.episodes}
      onSaved={reload}
      back={back}
      msg={msg}
      setMsg={setMsg}
    />
  );
}

function Form({ id, initial, episodes, onSaved, back, msg, setMsg }: {
  id: string | null; initial: FormState; episodes: EpisodeRow[]; onSaved: () => void; back: React.ReactNode;
  msg: Msg | null; setMsg: (m: Msg | null) => void;
}) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const fid = useId();
  const f = (k: string) => `${fid}-${k}`;

  const ready = episodes.filter((e) => e.mux_status === 'ready').length;
  const bundle = s.coin_price ? bundlePrice({ coinPrice: s.coin_price } as Series) : null;

  const save = async (action: 'draft' | 'schedule' | 'live') => {
    const missing = [
      !s.title_en.trim() && 'English title',
      !s.title_hi.trim() && 'Hindi title',
      action !== 'draft' && !s.coin_price && 'coins per locked episode',
      action === 'schedule' && !s.date && 'publish date',
    ].filter(Boolean) as string[];
    if (missing.length) {
      setMsg({ tone: 'error', text: `Please add: ${missing.join(', ')}.` });
      return;
    }
    const status: SeriesStatus = action === 'draft' ? 'draft' : action === 'schedule' ? 'scheduled' : 'live';
    let publish_at: string | null = s.date ? fromIst(s.date, s.time) : null;
    if (action === 'schedule' && publish_at && new Date(publish_at).getTime() < Date.now()) {
      setMsg({ tone: 'error', text: 'The publish time is in the past. Pick a future time or use “Publish now”.' });
      return;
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
      } else {
        const { series } = await api<{ series: SeriesRow }>('/admin/series', { body });
        flash = { ...done, text: status === 'draft' ? 'Series created as a draft.' : done.text };
        router.replace(`/series/${series.id}`);
      }
    } catch (e) {
      setMsg({ tone: 'error', text: `Not saved: ${errorText(e)}` });
    } finally {
      setBusy(false);
    }
  };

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
            Live series show in the app right away. Scheduled series stay hidden; automatic go-live at the scheduled time is not switched on yet, so use “Publish now” on the day.
          </p>
        </Card>
      </div>

      <Card
        title={<>Episodes <span className="font-medium text-muted">· {episodes.length} files · {ready} ready</span></>}
        aside={<span className="text-sm text-muted">Videos upload to Mux; each turns Ready when transcoding finishes</span>}
      >
        <div className="rounded-[14px] border-2 border-dashed border-field bg-[#FAF9FB] p-[22px] text-center text-[15px] text-muted-2">
          <b className="text-ink">Drop episode MP4s here</b> · named in order (ep01.mp4, ep02.mp4 …)
          <span className="mt-1 block text-[13px] text-muted">Upload connects to Mux next – not active yet.</span>
        </div>
        {episodes.length > 0 ? (
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full min-w-[640px] border-collapse text-[15px]">
              <caption className="sr-only">Episodes and Mux status</caption>
              <thead className="sticky top-0 bg-card">
                <tr>
                  <th scope="col" className={th}>#</th>
                  <th scope="col" className={th}>Title</th>
                  <th scope="col" className={th}>Length</th>
                  <th scope="col" className={th}>Access</th>
                  <th scope="col" className={th}>Mux status</th>
                </tr>
              </thead>
              <tbody>
                {episodes.map((e) => (
                  <tr key={e.id}>
                    <td className={`${td} font-bold`}>{e.number}</td>
                    <td className={td}>{e.title_en || <span className="text-muted">—</span>}</td>
                    <td className={`${td} text-muted-2`}>{formatLength(e.duration_sec)}</td>
                    <td className={td}>{e.number <= s.free_episodes ? 'Free' : `${s.coin_price || '—'} coins`}</td>
                    <td className={td}><MuxBadge status={e.mux_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">{id ? 'No episodes yet.' : 'Save the series first, then add episodes.'}</p>
        )}
      </Card>
    </div>
  );
}
