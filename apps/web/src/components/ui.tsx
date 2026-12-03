'use client';

import type { Localized, Series } from '@drama/shared';
import React, { useEffect } from 'react';
import { WEB_STRINGS } from '@/lib/i18n';
import { actions, useWeb } from '@/lib/store';

/** Current language strings + a picker for Localized values. */
export function useT() {
  const { lang } = useWeb();
  return { t: WEB_STRINGS[lang], lang, L: (v: Localized) => v[lang] };
}

/** Keeps <html lang> in sync with the saved language (Devanagari line-height, screen readers). */
export function LangSync() {
  const { lang } = useWeb();
  // `?lang=hi` / `?lang=en` in any link sets the language (e.g. Hindi links shared on WhatsApp).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'hi' || q === 'en') actions.setLang(q);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}

export function CoinDot({ size = 22 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex flex-none items-center justify-center rounded-full bg-coin font-bold text-coin-ink"
      style={{ width: size, height: size, fontSize: size * 0.56 }}
    >
      C
    </span>
  );
}

type IconName = 'play' | 'plus' | 'check' | 'lock' | 'search' | 'chevL' | 'chevR' | 'close' | 'apple' | 'google' | 'shield';
export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, className };
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'play': return <svg {...p} fill="currentColor"><path d="M7 4v16l13-8z" /></svg>;
    case 'plus': return <svg {...p}><path {...s} d="M12 5v14M5 12h14" /></svg>;
    case 'check': return <svg {...p}><path {...s} d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
    case 'lock': return <svg {...p}><path {...s} strokeWidth={2} d="M6 11V8a6 6 0 0 1 12 0v3" /><rect {...s} strokeWidth={2} x="5" y="11" width="14" height="10" rx="2" /></svg>;
    case 'search': return <svg {...p}><circle {...s} cx="11" cy="11" r="7" /><path {...s} d="M20 20l-3.5-3.5" /></svg>;
    case 'chevL': return <svg {...p}><path {...s} d="M15 5l-7 7 7 7" /></svg>;
    case 'chevR': return <svg {...p}><path {...s} d="M9 5l7 7-7 7" /></svg>;
    case 'close': return <svg {...p}><path {...s} d="M6 6l12 12M18 6L6 18" /></svg>;
    case 'shield': return <svg {...p}><path {...s} strokeWidth={2} d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /></svg>;
    case 'apple': return <svg {...p} fill="currentColor"><path d="M16.4 12.6c0-2.5 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.6 1.3 10.1.8 1.2 1.8 2.6 3.1 2.5 1.3-.1 1.7-.8 3.3-.8 1.5 0 1.9.8 3.3.8 1.4 0 2.2-1.2 3-2.4 1-1.4 1.3-2.7 1.4-2.8-.1 0-2.6-1-2.6-4.3zM14 5.3c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.5 2.8-1.3z" /></svg>;
    case 'google': return (
      <svg {...p}>
        <path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.5z" />
        <path fill="#34A853" d="M12 22.5c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10.5 10.5 0 0 0 12 22.5z" />
        <path fill="#FBBC05" d="M6.2 14.1a6.3 6.3 0 0 1 0-4V7.4H2.7a10.5 10.5 0 0 0 0 9.4z" />
        <path fill="#EA4335" d="M12 5.7c1.5 0 2.9.5 4 1.6l3-3A10.5 10.5 0 0 0 2.7 7.4l3.5 2.7C7 7.5 9.3 5.7 12 5.7z" />
      </svg>
    );
  }
}

/** Mix a hex colour toward white (amt > 0) or black (amt < 0). Same as the mobile poster. */
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Series artwork: the real poster when `posterUrl` exists, otherwise a styled placeholder
 * in the series colour (gradient, rings, watermark letter, title) matching the mobile app.
 */
export function Poster({ series, showTitle = true, className = '', children, size = 'md' }: {
  series: Series; showTitle?: boolean; className?: string; children?: React.ReactNode; size?: 'sm' | 'md' | 'lg';
}) {
  const { L } = useT();
  const title = L(series.title);
  const base = series.posterColor;
  return (
    <span
      className={`relative block overflow-hidden ${className}`}
      style={{ background: `linear-gradient(160deg, ${shade(base, 0.28)} 0%, ${base} 45%, ${shade(base, -0.55)} 100%)` }}
    >
      {series.posterUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={series.posterUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <span aria-hidden className="absolute left-1/2 top-[30%] aspect-square w-[120%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/10" />
          <span aria-hidden className="absolute left-1/2 top-[30%] aspect-square w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/10" />
          <span aria-hidden className="absolute left-1/2 top-[30%] aspect-square w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-coin/10" />
          {size !== 'sm' && (
            <span aria-hidden className="absolute right-2 top-[18%] font-heading font-extrabold leading-none text-white/[0.08]" style={{ fontSize: size === 'lg' ? 220 : 110 }}>
              {Array.from(title)[0]}
            </span>
          )}
          {showTitle && (
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent to-black/70 p-3 pt-10 font-heading text-base font-extrabold uppercase leading-tight [text-shadow:0_2px_6px_rgba(0,0,0,.5)]">
              {title}
            </span>
          )}
        </>
      )}
      {children}
    </span>
  );
}
