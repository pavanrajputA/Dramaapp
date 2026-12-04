'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { actions, useWeb } from '@/lib/store';
import { CoinDot, Icon, useT } from './ui';

export function Logo() {
  const { t } = useT();
  return (
    <Link href="/" className="flex items-center gap-2.5 hover:text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" width={36} height={36} className="h-9 w-9 rounded-[10px]" />
      <span className="font-heading text-[21px] font-bold">{t.appName}</span>
    </Link>
  );
}

export function Header({ search = true }: { search?: boolean }) {
  const { t, lang } = useT();
  const { balance, user, offline, ready } = useWeb();
  const router = useRouter();
  const [q, setQ] = useState('');

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
      {offline && <p role="alert" className="bg-coin/15 px-7 py-2 text-center text-coin">{t.watch.offline}</p>}
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-8 gap-y-3 px-7 py-3.5">
        <Logo />
        <nav aria-label="Main" className="flex gap-6 text-[17px] font-semibold">
          <Link href="/">{t.nav.home}</Link>
          <Link href="/#series">{t.nav.all}</Link>
          <Link href="/#new">{t.nav.new}</Link>
          <Link href="/#vip">{t.nav.vip}</Link>
        </nav>
        {search && (
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/?q=${encodeURIComponent(q)}#series`);
            }}
            className="flex h-11 min-w-[220px] flex-1 items-center gap-2.5 rounded-full border border-line bg-surface px-4"
          >
            <Icon name="search" size={18} className="text-faint" />
            <label className="sr-only" htmlFor="site-search">{t.nav.search}</label>
            <input
              id="site-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.nav.search}
              className="h-full flex-1 bg-transparent text-base text-white placeholder:text-faint focus:outline-none"
            />
          </form>
        )}
        <div className="ml-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => actions.setLang(lang === 'en' ? 'hi' : 'en')}
            aria-label={t.nav.langAria}
            className="h-11 rounded-full border border-line px-4 text-base font-semibold hover:border-line-strong"
          >
            {t.nav.lang}
          </button>
          <span className="flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[17px] font-bold">
            <CoinDot />
            {/* Show a placeholder until the server balance arrives, never a misleading "0 coins". */}
            {ready ? t.nav.coins(balance) : <span aria-label="…">…</span>}
          </span>
          {user ? (
            <button type="button" onClick={() => actions.signOut()} className="flex h-11 items-center gap-2 rounded-full bg-surface-2 px-4 font-bold" title={t.nav.signOut}>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cta text-sm">{user.name[0]}</span>
              <span className="hidden sm:inline">{t.nav.signOut}</span>
            </button>
          ) : (
            <Link href="/sign-in" className="flex h-11 items-center rounded-full bg-white px-5 text-[17px] font-bold text-bg hover:text-bg">
              {t.nav.signIn}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const { t } = useT();
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-7 py-10 text-muted sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-2">
          <span className="font-heading text-xl font-bold text-white">{t.appName}</span>
          <span>{t.footer.tagline}</span>
        </div>
        <div className="flex flex-col gap-2"><span className="font-bold text-white">{t.footer.watch}</span><Link href="/#series">{t.nav.all}</Link><Link href="/#new">{t.home.fresh}</Link><Link href="/#vip">VIP</Link></div>
        <div className="flex flex-col gap-2"><span className="font-bold text-white">{t.footer.help}</span><a href="mailto:support@example.com">{t.footer.support}</a><a href="#">{t.footer.restore}</a><a href="#">{t.footer.del}</a></div>
        <div className="flex flex-col gap-2"><span className="font-bold text-white">{t.footer.legal}</span><a href="#">{t.footer.privacy}</a><a href="#">{t.footer.terms}</a></div>
      </div>
    </footer>
  );
}
