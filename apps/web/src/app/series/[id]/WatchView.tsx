'use client';

import { COIN_PACKS, GENRE_LABELS, bundlePrice, type Series, type VipPlan } from '@drama/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckoutDialog, type Purchase } from '@/components/Checkout';
import { CoinDot, Icon, Poster, useT } from '@/components/ui';
import { actions, useWeb, type EpisodeView } from '@/lib/store';

const PAGE = 20;
type Pick = { kind: 'vip'; plan: VipPlan['id'] } | { kind: 'coins'; packId: string };
type Loaded = { series: Series; episodes: EpisodeView[] } | 'loading' | 'missing';

/** Loads the series for this viewer from the API (re-loads after unlocks/VIP so video URLs appear). */
export function WatchView({ seriesId }: { seriesId: string }) {
  const web = useWeb();
  const { t } = useT();
  const [data, setData] = useState<Loaded>('loading');
  const key = `${web.ready}|${web.vipPlan}|${web.unlocked.length}|${web.user?.phone ?? ''}`;

  useEffect(() => {
    if (!web.ready) return;
    let live = true;
    actions.loadSeries(seriesId).then(
      (d) => live && setData(d),
      () => live && setData('missing'),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seriesId, key]);

  if (data === 'loading') return <main className="min-h-[80vh]" aria-busy="true" />;
  if (data === 'missing')
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-[1280px] flex-col items-center justify-center gap-4 px-7 text-center">
        <h1 className="font-heading text-3xl font-bold">{t.home.empty}</h1>
        <Link href="/" className="rounded-full bg-cta px-6 py-3 font-bold">{t.watch.home}</Link>
      </main>
    );
  return <Watch series={data.series} episodes={data.episodes} />;
}

function Watch({ series, episodes }: { series: Series; episodes: EpisodeView[] }) {
  const { t, L, lang } = useT();
  const web = useWeb();
  const router = useRouter();
  const params = useSearchParams();

  const saved = web.progress[series.id]?.episode;
  const n = Math.min(series.episodeCount, Math.max(1, Number(params.get('ep') ?? saved ?? 1) || 1));
  const ep = episodes[n - 1];
  // The server decides: locked episodes come back without a video URL.
  const open = !!ep && !ep.locked;

  const [tab, setTab] = useState<'eps' | 'about'>('eps');
  const [page, setPage] = useState(Math.floor((n - 1) / PAGE));
  const [pick, setPick] = useState<Pick>({ kind: 'vip', plan: 'vip_monthly' });
  const [buy, setBuy] = useState<Purchase | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const go = (to: number) => router.replace(`/series/${series.id}?ep=${to}`, { scroll: false });

  useEffect(() => {
    if (open) actions.saveProgress(series.id, n);
  }, [series.id, n, open]);

  // Clear the message only when moving to another episode (an unlock keeps "Episode N unlocked" visible).
  useEffect(() => {
    setNotice(null);
    setPage(Math.floor((n - 1) / PAGE));
  }, [series.id, n]);

  const unlock = async (bundle: boolean) => {
    setBusy(true);
    const r = bundle ? await actions.unlockBundle(series, n) : await actions.unlockEpisode(series, n);
    setBusy(false);
    setNotice(r.ok ? t.watch.unlocked(n) : r.reason === 'INSUFFICIENT_COINS' ? t.watch.notEnough : t.watch.error);
    if (!r.ok && r.reason === 'INSUFFICIENT_COINS') setPick({ kind: 'coins', packId: 'coins_300' });
  };

  const payLabel =
    pick.kind === 'vip'
      ? t.watch.pay(pick.plan === 'vip_weekly' ? t.watch.weeklyVip : t.watch.monthlyVip)
      : t.watch.pay(t.watch.packCoins((COIN_PACKS.find((p) => p.id === pick.packId)?.coins ?? 0).toLocaleString('en-IN')));

  const ring = (on: boolean) => (on ? 'border-2 border-cta bg-[#2A1838]' : 'border border-line-strong bg-bg');
  const more = web.catalog.filter((s) => s.id !== series.id).slice(0, 6);
  const from = page * PAGE + 1;
  const to = Math.min(series.episodeCount, from + PAGE - 1);

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-7 pb-8 pt-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-faint">
        <Link href="/" className="text-muted">{t.watch.home}</Link><span>/</span>
        <Link href={`/series/${series.id}`} className="text-muted">{L(series.title)}</Link><span>/</span>
        <span className="text-white" aria-current="page">{t.home.episode(n)}</span>
      </nav>

      <div className="flex flex-wrap items-start gap-8">
        {/* Player */}
        <section aria-label={t.watch.of(n, series.episodeCount)} className="flex w-full max-w-[420px] flex-col gap-3.5">
          <div className="relative aspect-[9/16] max-h-[760px] overflow-hidden rounded-[26px] bg-black shadow-[0_24px_60px_rgba(0,0,0,.45)]">
            {open && ep?.videoUrl ? (
              <video
                key={ep.id}
                src={ep.videoUrl}
                autoPlay
                playsInline
                controls
                onEnded={() => n < series.episodeCount && go(n + 1)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <Poster series={series} showTitle={false} size="lg" className="!absolute inset-0">
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-3.5 bg-[rgba(12,9,16,.66)] p-7 text-center">
                  <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-coin/15 text-coin"><Icon name="lock" size={38} /></span>
                  <span className="font-heading text-2xl font-bold">{t.watch.lockedTitle(n)}</span>
                  <span className="max-w-[280px] text-[17px] text-soft">{t.watch.lockedBody(series.freeEpisodes)}</span>
                </span>
              </Poster>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" disabled={n <= 1} onClick={() => go(n - 1)} className="flex h-[50px] items-center justify-center gap-2 rounded-full border border-line bg-surface font-bold disabled:opacity-40">
              <Icon name="chevL" size={16} />{t.watch.prev(Math.max(1, n - 1))}
            </button>
            <button type="button" disabled={n >= series.episodeCount} onClick={() => go(n + 1)} className="flex h-[50px] items-center justify-center gap-2 rounded-full border border-line bg-surface font-bold disabled:opacity-40">
              {t.watch.next(Math.min(series.episodeCount, n + 1))}<Icon name="chevR" size={16} />
            </button>
          </div>
        </section>

        <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-6">
          {/* Series header */}
          <div className="flex flex-wrap items-start gap-4">
            <Poster series={series} showTitle={false} size="sm" className="h-[120px] w-[84px] flex-none rounded-[14px]" />
            <div className="flex min-w-[200px] flex-1 flex-col gap-2">
              <h1 className="font-heading text-[clamp(28px,3vw,38px)] font-extrabold leading-tight">{L(series.title)}</h1>
              <div className="flex flex-wrap items-center gap-2">
                {series.genres.map((g) => <span key={g} className="rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold">{GENRE_LABELS[g][lang]}</span>)}
                <span className="text-muted">{t.watch.meta(series.episodeCount, series.freeEpisodes)}</span>
              </div>
            </div>
            <button
              type="button"
              aria-pressed={web.following.includes(series.id)}
              onClick={() => actions.toggleFollow(series.id)}
              className="flex h-[46px] flex-none items-center gap-2 rounded-full border-[1.5px] border-line-strong px-5 font-bold"
            >
              <Icon name={web.following.includes(series.id) ? 'check' : 'plus'} size={18} />
              {web.following.includes(series.id) ? t.home.following : t.home.follow}
            </button>
          </div>

          {notice && (
            <p role="status" className={`rounded-2xl px-4 py-3 font-semibold ${notice === t.watch.notEnough ? 'bg-coin/10 text-coin' : 'bg-success-bg text-success'}`}>{notice}</p>
          )}
          {web.vipPlan && <p className="rounded-2xl bg-success-bg px-4 py-3 font-semibold text-success">{t.watch.vipActive}</p>}

          {/* Paywall – shown on a locked episode */}
          {!open && (
            <section aria-label={t.watch.unlock(n)} className="flex flex-col gap-4 rounded-[26px] border border-[#45305A] bg-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <h2 className="font-heading text-2xl font-bold">{t.watch.keep}</h2>
                <span className="flex items-center gap-2 rounded-full bg-bg px-3.5 py-1.5"><CoinDot size={20} />{t.watch.youHave} <b>{web.balance.toLocaleString('en-IN')} {t.watch.coins}</b></span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" disabled={busy} onClick={() => unlock(false)} className="flex min-h-16 flex-col items-center justify-center rounded-[18px] bg-coin text-[#2A1A00]">
                  <span className="text-lg font-extrabold">{t.watch.unlock(n)}</span>
                  <span className="font-semibold">{series.coinPrice} {t.watch.coins}</span>
                </button>
                <button type="button" disabled={busy} onClick={() => unlock(true)} className="flex min-h-16 flex-col items-center justify-center rounded-[18px] border border-line-strong bg-bg">
                  <span className="text-lg font-bold">{t.watch.bundle}</span>
                  <span className="font-bold text-success">{bundlePrice(series)} {t.watch.coins} · {t.watch.save}</span>
                </button>
              </div>
              <div className="flex items-center gap-3 text-faint"><span className="h-px flex-1 bg-line" />{t.watch.needMore}<span className="h-px flex-1 bg-line" /></div>
              <div role="radiogroup" aria-label={t.home.vipTag} className="grid gap-3 sm:grid-cols-2">
                {(['vip_weekly', 'vip_monthly'] as const).map((plan) => {
                  const on = pick.kind === 'vip' && pick.plan === plan;
                  return (
                    <button key={plan} type="button" role="radio" aria-checked={on} onClick={() => setPick({ kind: 'vip', plan })} className={`flex min-h-[92px] flex-col items-start gap-0.5 rounded-[18px] px-4 py-3.5 text-left ${ring(on)}`}>
                      <span className="flex w-full items-center justify-between">
                        <span className="text-lg font-bold">{plan === 'vip_weekly' ? t.watch.weeklyVip : t.watch.monthlyVip}</span>
                        <span className={`h-5 w-5 rounded-full ${on ? 'border-[6px] border-cta bg-white' : 'border-2 border-[#6E6478]'}`} />
                      </span>
                      <span className="text-muted">[₹ price] {plan === 'vip_weekly' ? t.home.perWeek : t.home.perMonth}</span>
                      <span className="text-sm font-bold text-coin">{plan === 'vip_weekly' ? t.watch.everyFree : t.watch.bestValue}</span>
                    </button>
                  );
                })}
              </div>
              <div role="radiogroup" aria-label={t.watch.coins} className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                {COIN_PACKS.map((p) => {
                  const on = pick.kind === 'coins' && pick.packId === p.id;
                  return (
                    <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => setPick({ kind: 'coins', packId: p.id })} className={`flex min-h-[70px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-2.5 ${ring(on)}`}>
                      <span className="flex items-center gap-1.5 text-lg font-extrabold text-coin"><CoinDot size={18} />{p.coins.toLocaleString('en-IN')}</span>
                      <span className="text-sm text-muted">[₹ price]</span>
                    </button>
                  );
                })}
              </div>
              <button type="button" onClick={() => setBuy(pick)} className="flex h-[58px] items-center justify-center gap-2.5 rounded-full bg-cta text-lg font-bold hover:bg-cta-hover">
                <Icon name="lock" size={18} />{payLabel}
              </button>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-faint">{t.watch.notes.map((x) => <span key={x}>{x}</span>)}</div>
            </section>
          )}

          {/* Episodes / About */}
          <section className="flex flex-col gap-3.5">
            <div role="tablist" className="flex gap-6 border-b border-line">
              {(['eps', 'about'] as const).map((k) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`border-b-[3px] py-2.5 text-lg ${tab === k ? 'border-cta font-bold text-white' : 'border-transparent font-semibold text-faint'}`}>
                  {k === 'eps' ? t.watch.episodes : t.watch.about}
                </button>
              ))}
            </div>
            {tab === 'about' ? (
              <p className="text-lg text-soft">{L(series.hook)}</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: Math.ceil(series.episodeCount / PAGE) }, (_, i) => {
                    const a = i * PAGE + 1, b = Math.min(series.episodeCount, a + PAGE - 1);
                    return (
                      <button key={i} type="button" aria-pressed={i === page} onClick={() => setPage(i)} className={`rounded-full px-3.5 py-1.5 font-semibold ${i === page ? 'bg-white text-bg' : 'bg-surface'}`}>{a}–{b}</button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2.5">
                  {episodes.slice(from - 1, to).map((e) => {
                    const isOpen = !e.locked;
                    const cur = e.number === n;
                    const watched = saved != null && e.number < saved && isOpen;
                    const sub = cur ? t.watch.now : !isOpen ? String(series.coinPrice) : watched ? '✓' : t.watch.freeTag;
                    return (
                      <Link
                        key={e.id}
                        href={`/series/${series.id}?ep=${e.number}`}
                        scroll={false}
                        aria-current={cur ? 'true' : undefined}
                        aria-label={`${t.home.episode(e.number)}${isOpen ? '' : `, ${series.coinPrice} ${t.watch.coins}`}`}
                        className={`flex h-[62px] flex-col items-center justify-center rounded-[14px] hover:text-white ${cur ? 'border-2 border-cta bg-[#2A1838]' : isOpen ? 'bg-surface' : 'border border-line bg-bg'}`}
                      >
                        <span className="text-lg font-bold">{e.number}</span>
                        <span className={`text-xs font-bold ${cur ? 'text-danger' : !isOpen ? 'text-coin' : 'text-success'}`}>{sub}</span>
                      </Link>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      <section className="mt-6 flex flex-col gap-4">
        <h2 className="font-heading text-[26px] font-bold">{t.watch.more}</h2>
        <div className="grid grid-cols-2 gap-[18px] sm:grid-cols-3 lg:grid-cols-6">
          {more.map((s) => (
            <Link key={s.id} href={`/series/${s.id}?ep=1`} className="flex flex-col gap-2 hover:text-white">
              <Poster series={s} className="aspect-[2/3] rounded-2xl" />
            </Link>
          ))}
        </div>
      </section>

      <CheckoutDialog purchase={buy} onClose={() => setBuy(null)} />
    </main>
  );
}
