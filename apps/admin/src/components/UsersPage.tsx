'use client';

import { useEffect, useId, useState } from 'react';
import { api, ApiError, errorText, formatWhen, useApi, type UserDetail, type UserRow } from '@/lib/api';
import { btnPrimary, btnSecondary, Card, input, Notice, PageTitle, td, th } from './ui';

const REASON_LABEL: Record<string, string> = {
  welcome: 'Welcome bonus', checkin: 'Daily check-in', ad: 'Rewarded ad', task: 'Task reward', purchase: 'Coin pack',
  refund: 'Refund', unlock: 'Unlock episode', unlock_bundle: 'Unlock next 10', admin_grant: 'Admin grant',
  admin_remove: 'Admin removal', merge: 'Account merge',
};

export function UsersPage() {
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const fid = useId();

  // Search as you type (phone digits or a user ID), debounced.
  useEffect(() => {
    const t = setTimeout(() => setQ(query.replace(/\s+/g, '')), 300);
    return () => clearTimeout(t);
  }, [query]);

  const list = useApi<{ users: UserRow[] }>(`/admin/users?q=${encodeURIComponent(q)}`);
  const users = list.data?.users ?? [];

  return (
    <div className="flex flex-col gap-5">
      <PageTitle>Users &amp; coins</PageTitle>

      <div className="flex max-w-[560px] flex-col gap-1.5">
        <label htmlFor={`${fid}-q`} className="text-sm font-semibold">Find a user</label>
        <input id={`${fid}-q`} type="search" className={input} placeholder="+91 98765 43210" value={query}
          onChange={(e) => setQuery(e.target.value)} aria-describedby={`${fid}-qh`} />
        <span id={`${fid}-qh`} className="text-[13px] text-muted">Phone number (any part) or the full user ID. Empty shows the newest 50 users.</span>
      </div>

      {list.error ? (
        <div className="flex flex-wrap items-center gap-3">
          <Notice tone="error">Couldn&apos;t load users: {errorText(list.error)}</Notice>
          <button type="button" className={btnSecondary} onClick={list.reload}>Try again</button>
        </div>
      ) : (
        <section className="overflow-x-auto rounded-2xl border border-line bg-card">
          <table className="w-full min-w-[640px] border-collapse text-[15px]">
            <caption className="sr-only">Users</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>User</th>
                <th scope="col" className={th}>Type</th>
                <th scope="col" className={th}>Joined</th>
                <th scope="col" className={`${th} text-right`}>Balance</th>
                <th scope="col" className={th}><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={selected === u.id ? 'bg-page' : undefined}>
                  <td className={td}>
                    <span className="flex flex-col">
                      <b>{u.name || u.phone || 'Guest (not signed in)'}</b>
                      <span className="font-mono text-[12px] text-muted">{u.phone && u.name ? `${u.phone} · ` : ''}{u.id}</span>
                    </span>
                  </td>
                  <td className={`${td} text-muted-2`}>{u.kind === 'member' ? 'Signed in' : 'Guest'}</td>
                  <td className={`${td} whitespace-nowrap text-muted-2`}>{formatWhen(u.created_at)}</td>
                  <td className={`${td} text-right font-bold`}>{u.balance.toLocaleString('en-IN')}</td>
                  <td className={`${td} text-right`}>
                    <button type="button" onClick={() => setSelected(u.id)} aria-pressed={selected === u.id}
                      className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-accent hover:text-accent-dark">
                      Open<span className="sr-only"> {u.phone || u.id}</span>
                    </button>
                  </td>
                </tr>
              ))}
              {!list.loading && users.length === 0 && (
                <tr><td colSpan={5} className={`${td} py-8 text-center text-muted`}>{q ? `No user matches “${query}”.` : 'No users yet.'}</td></tr>
              )}
              {list.loading && !list.data && (
                <tr><td colSpan={5} className={`${td} py-8 text-center text-muted`}>Loading users…</td></tr>
              )}
            </tbody>
          </table>
        </section>
      )}

      {selected && <UserDetailView key={selected} id={selected} onChanged={list.reload} />}
    </div>
  );
}

function UserDetailView({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { data, error, loading, reload } = useApi<UserDetail>(`/admin/users/${id}`);
  const [mode, setMode] = useState<'grant' | 'remove'>('grant');
  const [coins, setCoins] = useState(100);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fid = useId();

  if (error) return <Notice tone="error">Couldn&apos;t load this user: {errorText(error)}</Notice>;
  if (loading && !data) return <p className="text-muted">Loading user…</p>;
  if (!data) return null;

  const { user, wallet, ledger } = data;
  const balance = wallet.balance;
  const ledgerSum = ledger.reduce((s, l) => s + l.delta, 0);
  const removeTooMuch = mode === 'remove' && coins > balance;
  const canApply = coins > 0 && coins <= 100_000 && reason.trim().length >= 3 && !removeTooMuch && !busy;

  const apply = async () => {
    if (!canApply) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ balance: number }>(`/admin/users/${id}/adjust`, {
        body: { delta: mode === 'grant' ? coins : -coins, reason: reason.trim() },
      });
      setMsg({ tone: 'ok', text: `${mode === 'grant' ? 'Granted' : 'Removed'} ${coins} coins · logged. New balance: ${r.balance}.` });
      setReason('');
      reload();
      onChanged();
    } catch (e) {
      setMsg({ tone: 'error', text: e instanceof ApiError && e.code === 'INSUFFICIENT_COINS' ? `Can't remove ${coins} – the balance is lower.` : `Not saved: ${errorText(e)}` });
    } finally {
      setBusy(false);
    }
  };

  const title = user.name || user.phone || 'Guest (not signed in)';
  return (
    <>
      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(320px,1fr))]">
        <Card>
          <div className="flex items-center gap-3.5">
            <span aria-hidden="true" className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-accent text-lg font-bold text-white">
              {user.name ? user.name[0].toUpperCase() : user.kind === 'member' ? 'U' : 'G'}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="text-lg font-bold">{title}</span>
              <span className="break-all text-sm text-muted">ID {user.id} · joined {formatWhen(user.created_at)}</span>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-3">
            {[
              ['Balance', `${balance.toLocaleString('en-IN')} coins`],
              ['VIP', wallet.vipPlan ? `${wallet.vipPlan === 'vip_weekly' ? 'Weekly' : 'Monthly'}${wallet.vipRenewsAt ? ` · until ${formatWhen(wallet.vipRenewsAt).split(',')[0]}` : ''}` : 'None'],
              ['Unlocked', `${wallet.unlocked.length} ep`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-page p-3">
                <dt className="text-[13px] text-muted">{k}</dt>
                <dd className="text-[15px] font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-2">
            Sign-in: {user.kind === 'member' ? `Phone ${user.phone ?? ''}` : 'Guest (not signed in yet)'} · App language: {user.lang === 'hi' ? 'Hindi' : 'English'} · Ads today: {wallet.adsToday}/{wallet.adsPerDay}
          </p>
        </Card>

        <Card title="Grant or remove coins">
          <div role="radiogroup" aria-label="Action" className="grid grid-cols-2 gap-1 rounded-xl bg-page p-1">
            {(['grant', 'remove'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => { setMode(m); setMsg(null); }}
                className={`min-h-11 rounded-[9px] text-[15px] font-bold ${mode === m ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}>
                {m === 'grant' ? 'Grant' : 'Remove'}
              </button>
            ))}
          </div>
          <div className="grid gap-3 [grid-template-columns:120px_1fr]">
            <label htmlFor={`${fid}-c`} className="flex flex-col gap-1.5 text-sm font-semibold">
              Coins
              <input id={`${fid}-c`} type="number" min={1} max={100000} className={input} value={coins}
                onChange={(e) => setCoins(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
            </label>
            <label htmlFor={`${fid}-r`} className="flex flex-col gap-1.5 text-sm font-semibold">
              Reason (required)
              <input id={`${fid}-r`} required minLength={3} maxLength={200} className={input} placeholder="e.g. Ticket #482 – episode failed to play"
                value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
          </div>
          {removeTooMuch && <p className="text-sm font-medium text-[#9E1F2F]">Can&apos;t remove more than the balance ({balance}).</p>}
          <button type="button" className={btnPrimary} disabled={!canApply} onClick={apply}>
            {busy ? 'Saving…' : mode === 'grant' ? `Grant ${coins} coins` : `Remove ${coins} coins`}
          </button>
          <div aria-live="polite">{msg && <Notice tone={msg.tone}>{msg.text}</Notice>}</div>
          <p className="text-[13px] text-muted">Added as a new ledger line with your name and reason. Lines are never edited or deleted.</p>
        </Card>
      </div>

      <Card title={<>Coin ledger <span className="font-medium text-muted">· balance = sum of all lines</span></>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-[15px]">
            <caption className="sr-only">Coin ledger for {title}</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>When</th>
                <th scope="col" className={th}>What</th>
                <th scope="col" className={th}>Reference</th>
                <th scope="col" className={th}>By</th>
                <th scope="col" className={`${th} text-right`}>Coins</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((l) => (
                <tr key={l.id}>
                  <td className={`${td} whitespace-nowrap text-muted-2`}>{formatWhen(l.created_at)}</td>
                  <td className={td}>
                    {REASON_LABEL[l.reason] ?? l.reason}
                    {l.note && <span className="block text-[13px] text-muted">“{l.note}”</span>}
                  </td>
                  <td className={`${td} max-w-[220px] truncate font-mono text-[13px] text-muted-2`} title={l.ref ?? ''}>{l.ref ?? '—'}</td>
                  <td className={`${td} text-muted-2`}>{l.actor}</td>
                  <td className={`${td} text-right font-bold ${l.delta >= 0 ? 'text-[#11613A]' : 'text-[#9E1F2F]'}`}>
                    {l.delta >= 0 ? `+${l.delta}` : `−${Math.abs(l.delta)}`}
                  </td>
                </tr>
              ))}
              {ledger.length === 0 && <tr><td colSpan={5} className={`${td} py-6 text-center text-muted`}>No ledger lines.</td></tr>}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={4} className="px-4 py-3 text-right text-sm font-semibold text-muted">
                  Balance{ledger.length >= 200 ? ' (latest 200 lines shown)' : ''}
                </th>
                <td className="px-4 py-3 text-right font-bold">{ledger.length >= 200 ? balance : ledgerSum}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </>
  );
}
