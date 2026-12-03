'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { bundlePrice, ECONOMY, GENRE_LABELS, type Genre, type Series } from '@drama/shared';
import { formatLength, type AdminSeries } from '@/lib/mock';
import { retryEpisode, saveSeries, useAdmin } from '@/lib/store';
import { btnPrimary, btnSecondary, Card, input, MuxBadge, PageTitle, StatusBadge, td, th } from './ui';

const ALL_GENRES = Object.keys(GENRE_LABELS) as Genre[];
// Placeholder poster colours until real artwork is uploaded.
const POSTER_COLORS = ['#4A1C34', '#1F3A4A', '#3A1F4D', '#2D3A1F', '#4D2E1A', '#1A2E4D'];

function blankSeries(): AdminSeries {
  return {
    id: 'new',
    title: { en: '', hi: '' },
    hook: { en: '', hi: '' },
    genres: [],
    posterColor: POSTER_COLORS[0],
    episodeCount: 0,
    freeEpisodes: ECONOMY.bundleSize,
    coinPrice: 60,
    status: 'draft',
    publishDate: '',
    publishTime: '19:00',
    featured: false,
    episodes: [],
  };
}

const slug = (t: string) =>
  t.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `series-${Date.now().toString(36)}`;

export function SeriesEditor({ id }: { id: string }) {
  const { series } = useAdmin();
  const stored = id === 'new' ? null : series.find((s) => s.id === id);
  if (id !== 'new' && !stored) {
    return (
      <div className="flex flex-col gap-4">
        <Link href="/" className="text-sm font-semibold text-accent">← All series</Link>
        <p className="text-muted-2">This series does not exist.</p>
      </div>
    );
  }
  // Re-mount the form when the stored record changes (e.g. after it loads from this browser's storage).
  return <Form key={stored ? JSON.stringify(stored) : 'new'} initial={stored ?? blankSeries()} isNew={id === 'new'} />;
}

function Form({ initial, isNew }: { initial: AdminSeries; isNew: boolean }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState('');
  const fid = useId();
  const f = (k: string) => `${fid}-${k}`;

  const ready = s.episodes.filter((e) => e.mux.kind === 'ready').length;
  const bundle = s.coinPrice ? bundlePrice({ coinPrice: s.coinPrice } as Series) : null;
  const errors = [
    !s.title.en.trim() && 'English title is required',
    !s.title.hi.trim() && 'Hindi title is required',
    !s.coinPrice && 'Set coins per locked episode',
    !s.publishDate && 'Pick a publish date',
  ].filter(Boolean) as string[];

  const save = (action: 'draft' | 'schedule') => {
    if (action === 'schedule' && errors.length) {
      setMsg(`Can't schedule yet: ${errors.join(', ')}.`);
      return;
    }
    if (action === 'draft' && !s.title.en.trim()) {
      setMsg('Add at least an English title to save a draft.');
      return;
    }
    const toSave = isNew ? { ...s, id: slug(s.title.en) } : s;
    saveSeries(toSave, action);
    setMsg(action === 'draft' ? 'Draft saved.' : `Scheduled for ${s.publishDate}, ${s.publishTime} IST.`);
    if (isNew) router.replace(`/series/${toSave.id}`);
  };

  const toggleGenre = (g: Genre) =>
    setS((x) => ({ ...x, genres: x.genres.includes(g) ? x.genres.filter((y) => y !== g) : [...x.genres, g] }));

  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        back={<Link href="/" className="text-sm font-semibold text-accent hover:text-accent-dark">← All series</Link>}
        actions={
          <>
            <button type="button" className={btnSecondary} onClick={() => save('draft')}>Save draft</button>
            <button type="button" className={btnPrimary} onClick={() => save('schedule')}>Schedule publish</button>
          </>
        }
      >
        <span className="mr-2.5">{s.title.en || 'New series'}</span>
        <span className="align-middle"><StatusBadge status={s.status} date={s.publishDate} time={s.publishTime} /></span>
      </PageTitle>

      <p role="status" aria-live="polite" className={msg ? 'rounded-[10px] bg-card px-3.5 py-2.5 text-sm font-medium text-muted-2 ring-1 ring-line' : 'sr-only'}>
        {msg}
      </p>

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(320px,1fr))]">
        <Card title="Series details">
          <div className="grid gap-3 sm:grid-cols-2">
            <label htmlFor={f('ten')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Title (English)
              <input id={f('ten')} className={input} value={s.title.en} onChange={(e) => setS({ ...s, title: { ...s.title, en: e.target.value } })} />
            </label>
            <label htmlFor={f('thi')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Title (Hindi)
              <input id={f('thi')} lang="hi" className={input} value={s.title.hi} onChange={(e) => setS({ ...s, title: { ...s.title, hi: e.target.value } })} />
            </label>
          </div>
          <label htmlFor={f('hen')} className="flex flex-col gap-1.5 text-sm font-semibold">
            Hook, one line (English)
            <textarea id={f('hen')} rows={2} className={`${input} py-2.5`} value={s.hook.en} onChange={(e) => setS({ ...s, hook: { ...s.hook, en: e.target.value } })} />
          </label>
          <label htmlFor={f('hhi')} className="flex flex-col gap-1.5 text-sm font-semibold">
            Hook, one line (Hindi)
            <textarea id={f('hhi')} lang="hi" rows={2} className={`${input} py-2.5`} value={s.hook.hi} onChange={(e) => setS({ ...s, hook: { ...s.hook, hi: e.target.value } })} />
          </label>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">Tags</legend>
            <div className="flex flex-wrap gap-2">
              {ALL_GENRES.map((g) => {
                const on = s.genres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleGenre(g)}
                    className={`min-h-11 rounded-full px-4 text-sm font-semibold ${on ? 'bg-ink text-white' : 'border border-field bg-white text-ink'}`}
                  >
                    {GENRE_LABELS[g].en}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex items-center gap-3.5">
            <div aria-label="Poster preview" role="img" className="h-24 w-[72px] rounded-[10px]" style={{ background: s.posterColor }} />
            <button type="button" className={btnSecondary} onClick={() => setMsg('Poster upload connects to storage with the backend.')}>
              Replace poster
            </button>
          </div>
        </Card>

        <Card title="Pricing & schedule">
          <div className="grid grid-cols-2 gap-3">
            <label htmlFor={f('free')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Free episodes
              <input id={f('free')} type="number" min={0} className={input} value={s.freeEpisodes}
                onChange={(e) => setS({ ...s, freeEpisodes: Math.max(0, Number(e.target.value) || 0) })} />
            </label>
            <label htmlFor={f('price')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Coins per locked episode
              <input id={f('price')} type="number" min={1} className={input} value={s.coinPrice ?? ''}
                onChange={(e) => setS({ ...s, coinPrice: e.target.value === '' ? null : Math.max(1, Number(e.target.value) || 1) })} />
            </label>
          </div>
          <p className="rounded-[10px] bg-page px-3 py-2.5 text-sm text-muted-2">
            “Unlock next {ECONOMY.bundleSize}” = {bundle != null ? `${bundle} coins` : '—'} ({Math.round(ECONOMY.bundleDiscount * 100)}% off, set app-wide)
          </p>
          <div className="grid grid-cols-2 gap-3">
            <label htmlFor={f('date')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Publish date
              <input id={f('date')} type="date" className={input} value={s.publishDate} onChange={(e) => setS({ ...s, publishDate: e.target.value })} />
            </label>
            <label htmlFor={f('time')} className="flex flex-col gap-1.5 text-sm font-semibold">
              Time (IST)
              <input id={f('time')} type="time" className={input} value={s.publishTime} onChange={(e) => setS({ ...s, publishTime: e.target.value })} />
            </label>
          </div>
          <label htmlFor={f('feat')} className="flex min-h-11 items-center gap-2.5 text-[15px]">
            <input id={f('feat')} type="checkbox" className="h-[18px] w-[18px] accent-accent" checked={s.featured}
              onChange={(e) => setS({ ...s, featured: e.target.checked })} />
            Feature on first launch (episode 1 autoplays)
          </label>
        </Card>
      </div>

      <Card
        title={<>Episodes <span className="font-medium text-muted">· {s.episodes.filter((e) => e.file).length} files · {ready} ready</span></>}
        aside={<span className="text-sm text-muted">Videos upload to Mux; each turns Ready when transcoding finishes</span>}
      >
        <div className="rounded-[14px] border-2 border-dashed border-field bg-[#FAF9FB] p-[22px] text-center text-[15px] text-muted-2">
          <b className="text-ink">Drop episode MP4s here</b> or{' '}
          <button type="button" className="font-semibold text-accent underline" onClick={() => setMsg('Mux upload connects with the backend.')}>choose files</button>
          {' '}· named in order (ep01.mp4, ep02.mp4 …)
        </div>
        {s.episodes.length > 0 ? (
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full min-w-[640px] border-collapse text-[15px]">
              <caption className="sr-only">Episode files and Mux status</caption>
              <thead className="sticky top-0 bg-card">
                <tr>
                  <th scope="col" className={th}>#</th>
                  <th scope="col" className={th}>File</th>
                  <th scope="col" className={th}>Length</th>
                  <th scope="col" className={th}>Access</th>
                  <th scope="col" className={th}>Mux status</th>
                </tr>
              </thead>
              <tbody>
                {s.episodes.map((e) => (
                  <tr key={e.n}>
                    <td className={`${td} font-bold`}>{e.n}</td>
                    <td className={td}>{e.file ?? <span className="text-muted">—</span>}</td>
                    <td className={`${td} text-muted-2`}>{formatLength(e.durationSec)}</td>
                    <td className={td}>{e.n <= s.freeEpisodes ? 'Free' : `${s.coinPrice ?? '—'} coins`}</td>
                    <td className={td}>
                      <span className="flex items-center gap-2">
                        <MuxBadge mux={e.mux} />
                        {e.mux.kind === 'failed' && !isNew && (
                          <button type="button" className="min-h-11 px-1 text-sm font-bold text-accent" onClick={() => retryEpisode(s.id, e.n)}>
                            Retry<span className="sr-only"> episode {e.n}</span>
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">No episodes yet.</p>
        )}
      </Card>
    </div>
  );
}
