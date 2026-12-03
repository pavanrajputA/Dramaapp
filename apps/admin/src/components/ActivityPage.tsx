'use client';

import { formatWhen } from '@/lib/mock';
import { resetDemo, useAdmin } from '@/lib/store';
import { btnSecondary, Card, PageTitle, td, th } from './ui';

export function ActivityPage() {
  const { activity } = useAdmin();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        actions={
          <button
            type="button"
            className={btnSecondary}
            onClick={() => {
              if (window.confirm('Reset all demo data in this browser?')) resetDemo();
            }}
          >
            Reset demo data
          </button>
        }
      >
        Activity log
      </PageTitle>
      <Card>
        <p className="text-sm text-muted">Every admin change is recorded here. Entries can't be edited or deleted.</p>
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
              {activity.map((a) => (
                <tr key={a.id}>
                  <td className={`${td} whitespace-nowrap text-muted-2`}>{formatWhen(a.at)}</td>
                  <td className={`${td} whitespace-nowrap`}>{a.who}</td>
                  <td className={td}>{a.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
