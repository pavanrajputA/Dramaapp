'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { session, useSession } from '@/lib/api';

const LINKS = [
  { href: '/', label: 'Series', match: (p: string) => p === '/' || p.startsWith('/series') },
  { href: '/users', label: 'Users & coins', match: (p: string) => p.startsWith('/users') },
  { href: '/activity', label: 'Activity log', match: (p: string) => p.startsWith('/activity') },
  { href: '/prices', label: 'Prices & packs', match: (p: string) => p.startsWith('/prices') },
] as const;

export function Sidebar() {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { email } = useSession();
  return (
    <aside className="flex max-w-[260px] flex-[1_1_220px] flex-col gap-1.5 bg-side px-3.5 py-5 text-white">
      <div className="flex items-center gap-2.5 px-2.5 pt-1.5 pb-[18px] text-lg font-bold">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
        Chaska Admin
      </div>
      <nav aria-label="Admin" className="flex flex-col gap-1.5">
        {LINKS.map((l) => {
          const active = l.match(pathname);
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-11 items-center rounded-[10px] px-3 text-[15px] ${
                active ? 'bg-side-active font-semibold text-white' : 'font-medium text-side-text hover:bg-side-active/60'
              }`}
            >
              {l.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col gap-2 px-2.5 pt-6">
        {email && <p className="truncate text-xs text-side-text/80" title={email}>Signed in as {email}</p>}
        <button
          type="button"
          onClick={() => {
            session.clear();
            router.replace('/login');
          }}
          className="flex min-h-11 items-center rounded-[10px] px-0 text-left text-[15px] font-medium text-side-text hover:text-white"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
