'use client';

import { errorText, formatWhen, useApi, type AuditRow } from '@/lib/api';
import { btnSecondary, Card, Notice, PageTitle, td, th } from './ui';

function describe(a: AuditRow) {
  const d = a.detail ?? {};
  switch (a.action) {
    case 'login':
      return 'Signed in to the admin panel';
    case 'grant_coins':
      return `Granted ${d.delta} coins to user ${a.target} – “${d.reason}”`;
    case 'remove_coins':
      return `Removed ${Math.abs(Number(d.delta))} coins from user ${a.target} – “${d.reason}”`;
    case 'create_series':
      return `Created series “${d.title_en ?? a.target}”`;
    case 'update_series': {
      const fields = Object.keys(d).filter((k) => k !== 'publish_at' || d.status === 'scheduled');
      const status = typeof d.status === 'string' ? ` → ${d.status}` : '';
      return `Updated series ${a.target}${status}${fields.length ? ` (${fields.join(', ')})` : ''}`;
    }
    default:
      return `${a.action}${a.target ? ` · ${a.target}` : ''}`;
  }
}

export function ActivityPage() {
  const { data, error, loading, reload } = useApi<{ audit: AuditRow[] }>('/admin/audit');
  const rows = data?.audit ?? [];
  return (
    <div className="flex flex-col gap-5">
      <PageTitle actions={<button type="button" className={btnSecondary} onClick={reload}>Refresh</button>}>Activity log</PageTitle>
      <Card>
        <p className="text-sm text-muted">Every admin action is recorded on the server. Entries can&apos;t be edited or deleted. Latest 200 shown.</p>
        {error ? (
          <Notice tone="error">Couldn&apos;t load the log: {errorText(error)}</Notice>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-[15px]">
              <caption className="sr-only">Admin actions, newest first</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>When</th>
                  <th scope="col" className={th}>Who</th>
                  <th scope="col" className={th}>What</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className={`${td} whitespace-nowrap text-muted-2`}>{formatWhen(a.created_at)}</td>
                    <td className={`${td} whitespace-nowrap`}>{a.actor}</td>
                    <td className={td}>{describe(a)}</td>
                  </tr>
                ))}
                {!loading && rows.length === 0 && <tr><td colSpan={3} className={`${td} py-8 text-center text-muted`}>No admin actions yet.</td></tr>}
                {loading && !data && <tr><td colSpan={3} className={`${td} py-8 text-center text-muted`}>Loading…</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
