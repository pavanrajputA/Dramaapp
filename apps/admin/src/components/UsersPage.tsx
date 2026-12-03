'use client';

import { useId, useState } from 'react';
import { formatWhen } from '@/lib/mock';
import { adjustCoins, balanceOf, useAdmin } from '@/lib/store';
import { btnPrimary, Card, input, PageTitle, td, th } from './ui';

export function UsersPage() {
  const { user } = useAdmin();
  const [query, setQuery] = useState(user.phone);
  const [mode, setMode] = useState<'grant' | 'remove'>('grant');
  const [coins, setCoins] = useState(100);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const fid = useId();

  const q = query.trim().toLowerCase().replace(/\s+/g, '');
  const found = !q || [user.phone, user.id, user.name].some((v) => v.toLowerCase().replace(/\s+/g, '').includes(q));
  const balance = balanceOf(user);
  const removeTooMuch = mode === 'remove' && coins > balance;
  const canApply = coins > 0 && reason.trim().length >= 3 && !removeTooMuch;

  const apply = () => {
    if (!canApply) return;
    adjustCoins(mode, coins, reason.trim());
    setMsg(`${mode === 'grant' ? 'Granted' : 'Removed'} ${coins} coins · logged.`);
    setReason('');
  };

  return (
    <div className="flex flex-col gap-5">
      <PageTitle>Users &amp; coins</PageTitle>

      <div className="flex max-w-[560px] flex-col gap-1.5">
        <label htmlFor={`${fid}-q`} className="text-sm font-semibold">Find a user</label>
        <input id={`${fid}-q`} type="search" className={input} value={query} onChange={(e) => setQuery(e.target.value)} aria-describedby={`${fid}-qh`} />
        <span id={`${fid}-qh`} className="text-[13px] text-muted">Phone, email or user ID</span>
      </div>

      {!found ? (
        <p className="rounded-2xl border border-line bg-card p-5 text-muted-2">No user matches “{query}”. (Demo has one user: {user.phone}.)</p>
      ) : (
        <>
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(320px,1fr))]">
            <Card>
              <div className="flex items-center gap-3.5">
                <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-lg font-bold text-white">
                  {user.name[0]}
                </span>
                <div className="flex flex-col">
                  <span className="text-lg font-bold">{user.name}</span>
                  <span className="text-sm text-muted">{user.phone} · ID {user.id} · joined {user.joined}</span>
                </div>
              </div>
              <dl className="grid grid-cols-3 gap-3">
                {[
                  ['Balance', `${balance.toLocaleString('en-IN')} coins`],
                  ['VIP', user.vip ?? 'None'],
                  ['Unlocked', `${user.unlocked} ep`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-page p-3">
                    <dt className="text-[13px] text-muted">{k}</dt>
                    <dd className="text-[15px] font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-muted-2">Sign-in: {user.signIn}</p>
            </Card>

            <Card title="Grant or refund coins">
              <div role="radiogroup" aria-label="Action" className="grid grid-cols-2 gap-1 rounded-xl bg-page p-1">
                {(['grant', 'remove'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => { setMode(m); setMsg(''); }}
                    className={`min-h-11 rounded-[9px] text-[15px] font-bold ${mode === m ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}
                  >
                    {m === 'grant' ? 'Grant' : 'Remove'}
                  </button>
                ))}
              </div>
              <div className="grid gap-3 [grid-template-columns:120px_1fr]">
                <label htmlFor={`${fid}-c`} className="flex flex-col gap-1.5 text-sm font-semibold">
                  Coins
                  <input id={`${fid}-c`} type="number" min={1} className={input} value={coins} onChange={(e) => setCoins(Math.max(0, Number(e.target.value) || 0))} />
                </label>
                <label htmlFor={`${fid}-r`} className="flex flex-col gap-1.5 text-sm font-semibold">
                  Reason (required)
                  <input id={`${fid}-r`} required className={input} placeholder="e.g. Ticket #482 – episode failed to play" value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
              </div>
              {removeTooMuch && <p className="text-sm font-medium text-[#9E1F2F]">Can't remove more than the balance ({balance}).</p>}
              <button type="button" className={btnPrimary} disabled={!canApply} onClick={apply}>
                {mode === 'grant' ? `Grant ${coins} coins` : `Remove ${coins} coins`}
              </button>
              <p role="status" aria-live="polite" className="text-sm font-semibold text-[#11613A]">{msg}</p>
              <p className="text-[13px] text-muted">Added as a new ledger line with your name. Lines are never edited or deleted.</p>
            </Card>
          </div>

          <Card title={<>Coin ledger <span className="font-medium text-muted">· balance = sum of all lines</span></>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-[15px]">
                <caption className="sr-only">Coin ledger for {user.name}</caption>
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
                  {user.ledger.map((l) => (
                    <tr key={l.id}>
                      <td className={`${td} whitespace-nowrap text-muted-2`}>{formatWhen(l.at)}</td>
                      <td className={td}>{l.what}</td>
                      <td className={`${td} font-mono text-[13px] text-muted-2`}>{l.ref}</td>
                      <td className={`${td} text-muted-2`}>{l.by}</td>
                      <td className={`${td} text-right font-bold ${l.delta >= 0 ? 'text-[#11613A]' : 'text-[#9E1F2F]'}`}>
                        {l.delta >= 0 ? `+${l.delta}` : `−${Math.abs(l.delta)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={4} className="px-4 py-3 text-right text-sm font-semibold text-muted">Balance</th>
                    <td className="px-4 py-3 text-right font-bold">{balance}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
