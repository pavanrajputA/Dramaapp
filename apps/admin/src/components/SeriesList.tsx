'use client';

import Link from 'next/link';
import { useState } from 'react';
import { errorText, useApi, type SeriesRow, type SeriesStatus } from '@/lib/api';
import { btnPrimary, btnSecondary, Notice, PageTitle, StatusBadge, td, th } from './ui';

const FILTERS: { key: 'all' | SeriesStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'draft', label: 'Draft' },
];

export function SeriesList() {
  const { data, error, loading, reload } = useApi<{ series: SeriesRow[] }>('/admin/series');
  const series = data?.series ?? [];
  const [filter, setFilter] = useState<'all' | SeriesStatus>('all');
  const rows = filter === 'all' ? series : series.filter((s) => s.status === filter);
  const count = (k: 'all' | SeriesStatus) => (k === 'all' ? series.length : series.filter((s) => s.status === k).length);

  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        actions={
          <Link href="/series/new" className={btnPrimary}>
            <span aria-hidden="true" className="text-lg leading-none">+</span>New series
          </Link>
        }
      >
        Series
      </PageTitle>

      <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const on = f.key === filter;
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={on}
              onClick={() => setFilter(f.key)}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${on ? 'bg-ink text-white' : 'border border-line bg-card text-ink hover:bg-page'}`}
            >
              {f.label} · {count(f.key)}
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="flex flex-wrap items-center gap-3">
          <Notice tone="error">Couldn&apos;t load series: {errorText(error)}</Notice>
          <button type="button" className={btnSecondary} onClick={reload}>Try again</button>
        </div>
      ) : (
        <section className="overflow-x-auto rounded-2xl border border-line bg-card">
          <table className="w-full min-w-[760px] border-collapse text-[15px]">
            <caption className="sr-only">Series and their publishing status</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>Series</th>
                <th scope="col" className={th}>Episodes ready</th>
                <th scope="col" className={th}>Free</th>
                <th scope="col" className={th}>Coins / episode</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className={td}>
                    <span className="flex items-center gap-3">
                      <span aria-hidden="true" className="h-12 w-9 flex-none rounded-md" style={{ background: s.poster_color }} />
                      <span className="flex flex-col">
                        <b>{s.title_en || 'Untitled series'}</b>
                        <span lang="hi" className="text-[13px] text-muted">{s.title_hi}</span>
                      </span>
                    </span>
                  </td>
                  <td className={`${td} text-muted-2`}>{s.ready_count ?? 0} / {s.episode_count}</td>
                  <td className={`${td} text-muted-2`}>{s.free_episodes}</td>
                  <td className={`${td} text-muted-2`}>{s.coin_price || '—'}</td>
                  <td className={td}><StatusBadge status={s.status} publishAt={s.publish_at} /></td>
                  <td className={`${td} text-right`}>
                    <Link href={`/series/${s.id}`} className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-accent hover:text-accent-dark">
                      Edit<span className="sr-only"> {s.title_en}</span>
                    </Link>
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={6} className={`${td} py-8 text-center text-muted`}>No series with this status.</td></tr>
              )}
              {loading && !data && (
                <tr><td colSpan={6} className={`${td} py-8 text-center text-muted`}>Loading series…</td></tr>
              )}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
