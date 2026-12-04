'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useSession } from '@/lib/api';
import { Sidebar } from './Sidebar';

/** Every page except /login needs an admin token; signed-in pages get the sidebar. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { token } = useSession();
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const onLogin = pathname === '/login';

  useEffect(() => {
    if (token === null && !onLogin) router.replace('/login');
    if (token && onLogin) router.replace('/');
  }, [token, onLogin, router]);

  if (onLogin) return <main className="flex min-h-screen items-center justify-center p-6">{children}</main>;
  if (!token) return <p className="p-7 text-muted">{token === undefined ? 'Loading…' : 'Redirecting to sign in…'}</p>;

  return (
    <div className="flex min-h-screen flex-wrap">
      <Sidebar />
      <main className="min-w-0 flex-[999_1_640px] p-7">{children}</main>
    </div>
  );
}
