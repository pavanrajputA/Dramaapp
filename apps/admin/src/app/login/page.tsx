'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { btnPrimary, input } from '@/components/ui';
import { api, errorText, session } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const id = useId();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { token } = await api<{ token: string }>('/admin/login', { body: { email: email.trim(), password }, auth: false });
      session.set(token, email.trim().toLowerCase());
      router.replace('/');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex w-full max-w-[400px] flex-col gap-4 rounded-2xl border border-line bg-card p-7 shadow-sm" aria-labelledby={`${id}-t`}>
      <div className="flex flex-col gap-1">
        <h1 id={`${id}-t`} className="text-2xl font-bold">[App name] Admin</h1>
        <p className="text-sm text-muted">Sign in to manage series, prices and user coins.</p>
      </div>
      <label htmlFor={`${id}-e`} className="flex flex-col gap-1.5 text-sm font-semibold">
        Email
        <input id={`${id}-e`} type="email" autoComplete="username" required className={input} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label htmlFor={`${id}-p`} className="flex flex-col gap-1.5 text-sm font-semibold">
        Password
        <input id={`${id}-p`} type="password" autoComplete="current-password" required className={input} value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && <p role="alert" className="rounded-[10px] bg-[#FDE2E6] px-3 py-2 text-sm font-semibold text-[#9E1F2F]">{error}</p>}
      <button type="submit" className={btnPrimary} disabled={busy || !email || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}
