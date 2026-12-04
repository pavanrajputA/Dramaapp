'use client';

import { GENRE_LABELS, type Genre, type Series } from '@drama/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { CheckoutDialog, type Purchase } from '@/components/Checkout';
import { Icon, Poster, useT } from '@/components/ui';
import { actions, useWeb } from '@/lib/store';

const watchHref = (s: Series, ep = 1) => `/series/${s.id}?ep=${ep}`;

export function HomeView() {
  const { t, L, lang } = useT();
  const { progress, following, catalog } = useWeb();
  const SERIES = catalog;
  const q = (useSearchParams().get('q') ?? '').trim().toLowerCase();
  const [mood, setMood] = useState<Genre | null>(null);
  const [buy, setBuy] = useState<Purchase | null>(null);

  // The API lists the featured series first.
  const featured = SERIES[0];
  if (!featured) return <main className="mx-auto min-h-[60vh] max-w-[1280px] px-7 py-16 text-xl text-muted">{t.home.empty}</main>;
  const isFollowing = following.includes(featured.id);
  const top = [...SERIES].sort((a, b) => (a.trendingRank ?? 99) - (b.trendingRank ?? 99)).slice(0, 10);
  const fresh = SERIES.filter((s) => s.isNew);
  const cont = Object.entries(progress)
    .sort((a, b) => b[1].at - a[1].at)
    .map(([id, p]) => ({ s: SERIES.find((x) => x.id === id)!, p }))
    .filter((x) => x.s);
  const filtered = SERIES.filter(
    (s) => (!mood || s.genres.includes(mood)) && (!q || s.title.en.toLowerCase().includes(q) || s.title.hi.includes(q)),
  );
  const moods = (Object.keys(GENRE_LABELS) as Genre[]).map((g) => ({ g, n: SERIES.filter((s) => s.genres.includes(g)).length })).filter((m) => m.n > 0);

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-14 px-7 pb-8 pt-8">
      {/* Hero */}
      <section aria-label={t.home.featured} className="relative grid items-center gap-10 overflow-hidden rounded-[32px] border border-line bg-gradient-to-br from-[#2A1220] via-surface to-bg p-8 md:grid-cols-[1fr_340px] md:p-12">
        <div className="flex min-w-0 flex-col gap-5">
          <span className="flex items-center gap-2 text-sm font-bold tracking-wide text-coin"><span className="h-2 w-2 rounded-full bg-cta" />{t.home.featured}</span>
          <h1 className="font-heading text-[clamp(40px,5vw,64px)] font-extrabold leading-[1.05]">{L(featured.title)}</h1>
          <p className="max-w-[560px] text-xl text-soft">{L(featured.hook)} {t.home.featuredHook}</p>
          <div className="flex flex-wrap items-center gap-2">
            {featured.genres.map((g) => <span key={g} className="rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold">{GENRE_LABELS[g][lang]}</span>)}
            <span className="text-muted">{t.home.meta(featured.episodeCount)}</span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={watchHref(featured)} className="flex h-14 items-center gap-2 rounded-full bg-cta px-7 text-lg font-bold hover:bg-cta-hover hover:text-white"><Icon name="play" size={20} />{t.home.watchFree}</Link>
            <button type="button" aria-pressed={isFollowing} onClick={() => actions.toggleFollow(featured.id)} className="flex h-14 items-center gap-2 rounded-full border-[1.5px] border-line-strong px-6 text-lg font-bold">
              <Icon name={isFollowing ? 'check' : 'plus'} size={20} />{isFollowing ? t.home.following : t.home.follow}
            </button>
          </div>
          <div className="flex flex-col gap-3 pt-2">
            <span className="font-semibold text-muted">{t.home.fromStart}</span>
            <div className="shelf flex gap-3 overflow-x-auto">
              {[1, 2, 3, 4, 5].map((n) => (
                <Link key={n} href={watchHref(featured, n)} className="flex w-[92px] flex-none flex-col gap-1.5">
                  <Poster series={featured} showTitle={false} size="sm" className="h-[130px] rounded-xl">
                    <span className="absolute left-2 top-2 rounded-md bg-success px-1.5 text-xs font-bold text-bg">{t.home.free}</span>
                  </Poster>
                  <span className="text-sm font-semibold">{t.home.episode(n)}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
        <Link href={watchHref(featured)} className="hidden md:block">
          <Poster series={featured} size="lg" className="aspect-[2/3] rounded-[26px] shadow-[0_30px_60px_rgba(0,0,0,.45)]">
            <span className="absolute right-4 top-4 rounded-full bg-success px-3 py-1 text-sm font-bold text-bg">{t.home.freeBadge(featured.freeEpisodes)}</span>
          </Poster>
        </Link>
      </section>

      {/* Perks */}
      <section className="grid gap-4 sm:grid-cols-3">
        {t.home.perks.map((p) => (
          <div key={p.title} className="flex items-center gap-4 rounded-[20px] border border-line bg-surface p-5">
            <span className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-surface-2 font-heading text-xl font-extrabold text-coin">{p.icon}</span>
            <span className="flex flex-col"><span className="text-lg font-bold">{p.title}</span><span className="text-muted">{p.sub}</span></span>
          </div>
        ))}
      </section>

      {cont.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-heading text-[26px] font-bold">{t.home.cont}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cont.slice(0, 3).map(({ s, p }) => (
              <Link key={s.id} href={watchHref(s, p.episode)} className="flex items-center gap-4 rounded-[20px] border border-line bg-surface p-3 hover:text-white">
                <Poster series={s} showTitle={false} size="sm" className="h-[100px] w-[72px] flex-none rounded-xl" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="truncate text-lg font-bold">{L(s.title)}</span>
                  <span className="text-muted">{t.home.left(p.episode)}</span>
                  <span className="h-1.5 rounded-full bg-surface-2"><span className="block h-1.5 rounded-full bg-cta" style={{ width: `${Math.round((p.episode / s.episodeCount) * 100)}%` }} /></span>
                </span>
                <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-cta"><Icon name="play" size={20} /></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Top 10 */}
      <section id="series" className="flex scroll-mt-24 flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-heading text-[26px] font-bold">{q || mood ? t.nav.all : t.home.top}</h2>
          {!q && !mood && <span className="text-muted">{t.home.topSub}</span>}
        </div>
        {q || mood ? (
          filtered.length ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
              {filtered.map((s) => <PosterCard key={s.id} s={s} />)}
            </div>
          ) : <p className="text-lg text-muted">{t.home.empty}</p>
        ) : (
          <div className="shelf flex gap-5 overflow-x-auto pb-2">
            {top.slice(0, 5).map((s, i) => (
              <Link key={s.id} href={watchHref(s)} className="flex flex-none items-end hover:text-white">
                <span aria-hidden className="-mr-4 font-heading text-[120px] font-extrabold leading-[0.8] text-transparent [-webkit-text-stroke:2px_#4A4256]">{i + 1}</span>
                <Poster series={s} className="aspect-[2/3] w-[170px] rounded-2xl" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Moods */}
      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-[26px] font-bold">{t.home.moods}</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {moods.map(({ g, n }) => {
            const s = SERIES.find((x) => x.genres.includes(g))!;
            const on = mood === g;
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setMood(on ? null : g);
                  document.getElementById('series')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`flex h-[110px] flex-col justify-end gap-0.5 rounded-[20px] p-[18px] text-left ${on ? 'ring-[3px] ring-coin' : ''}`}
                style={{ background: s.posterColor }}
              >
                <span className="font-heading text-xl font-bold">{GENRE_LABELS[g][lang]}</span>
                <span className="text-soft">{t.home.seriesCount(n)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* New */}
      <section id="new" className="flex scroll-mt-24 flex-col gap-4">
        <h2 className="font-heading text-[26px] font-bold">{t.home.fresh}</h2>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
          {fresh.map((s) => <PosterCard key={s.id} s={s} tag={t.home.newTag} />)}
        </div>
      </section>

      {/* VIP */}
      <section id="vip" className="grid scroll-mt-24 items-center gap-8 rounded-[32px] border border-[#45305A] bg-gradient-to-br from-[#2A1838] to-surface p-8 md:grid-cols-[1fr_auto] md:p-12">
        <div className="flex flex-col gap-4">
          <span className="w-fit rounded-full bg-coin px-3 py-1 text-sm font-extrabold text-coin-ink">{t.home.vipTag}</span>
          <h2 className="font-heading text-[clamp(28px,3vw,40px)] font-extrabold leading-tight">{t.home.vipTitle}</h2>
          <ul className="flex flex-col gap-2 text-lg text-soft">
            {t.home.vipPoints.map((p) => <li key={p} className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-success-bg text-success"><Icon name="check" size={16} /></span>{p}</li>)}
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {(['vip_weekly', 'vip_monthly'] as const).map((plan) => {
              const monthly = plan === 'vip_monthly';
              return (
                <button key={plan} type="button" onClick={() => setBuy({ kind: 'vip', plan })} className={`relative flex min-w-[200px] flex-col items-start gap-1 rounded-[22px] bg-bg p-5 text-left ${monthly ? 'border-2 border-cta' : 'border border-line-strong'}`}>
                  {monthly && <span className="absolute -top-3 right-4 rounded-full bg-cta px-2.5 text-xs font-bold">{t.home.best}</span>}
                  <span className="text-lg font-bold">{monthly ? t.home.monthly : t.home.weekly}</span>
                  <span className="font-heading text-2xl font-extrabold">[₹ price]</span>
                  <span className="text-muted">{monthly ? t.home.perMonth : t.home.perWeek}</span>
                  <span className={`mt-2 w-full rounded-full py-2 text-center font-bold ${monthly ? 'bg-cta' : 'bg-surface-2'}`}>{monthly ? t.home.chooseM : t.home.chooseW}</span>
                </button>
              );
            })}
          </div>
          <span className="flex items-center justify-center gap-2 text-sm text-faint"><Icon name="shield" size={16} />{t.home.stripe}</span>
        </div>
      </section>

      {/* App download */}
      <section className="flex flex-wrap items-center justify-between gap-6 rounded-[32px] border border-line bg-surface p-8 md:p-10">
        <div className="flex max-w-[620px] flex-col gap-2">
          <h2 className="font-heading text-[28px] font-bold">{t.home.phoneTitle}</h2>
          <p className="text-lg text-muted">{t.home.phoneBody}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {[t.home.appStore, t.home.playStore].map(([small, big], i) => (
            <a key={big} href="#" className="flex h-14 items-center gap-3 rounded-2xl bg-white px-5 text-bg hover:text-bg">
              {i === 0 ? <Icon name="apple" size={24} /> : <Icon name="play" size={22} />}
              <span className="flex flex-col leading-tight"><span className="text-xs">{small}</span><span className="text-lg font-bold">{big}</span></span>
            </a>
          ))}
        </div>
      </section>

      <CheckoutDialog purchase={buy} onClose={() => setBuy(null)} />
    </main>
  );
}

function PosterCard({ s, tag }: { s: Series; tag?: string }) {
  const { t, lang } = useT();
  return (
    <Link href={watchHref(s)} className="flex flex-col gap-2 hover:text-white">
      <Poster series={s} className="aspect-[2/3] rounded-2xl transition-transform hover:-translate-y-1">
        {tag && <span className="absolute left-3 top-3 rounded-md bg-cta px-2 text-xs font-bold">{tag}</span>}
      </Poster>
      <span className="text-muted">{t.home.freshMeta(GENRE_LABELS[s.genres[0]][lang], s.episodeCount)}</span>
    </Link>
  );
}
