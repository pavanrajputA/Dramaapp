import type { ReactNode } from 'react';
import { toIst, type MuxStatus, type SeriesStatus } from '@/lib/format';

export const btnPrimary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-accent px-[18px] text-[15px] font-bold text-white hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50';
export const btnSecondary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-field bg-card px-[18px] text-[15px] font-semibold text-ink hover:bg-page';
export const input =
  'min-h-11 w-full rounded-[10px] border border-field bg-white px-3 text-[15px] text-ink placeholder:text-muted';

export function Card({ title, children, aside }: { title?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3.5 rounded-2xl border border-line bg-card p-5">
      {(title || aside) && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

const TONES = {
  green: 'bg-[#DDF5E8] text-[#11613A]',
  blue: 'bg-[#E3ECFF] text-[#1F4FB0]',
  amber: 'bg-[#FFF1D6] text-[#7A4A00]',
  red: 'bg-[#FDE2E6] text-[#9E1F2F]',
  grey: 'bg-[#EEEBF2] text-[#4E4858]',
} as const;

export function Badge({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <span className={`inline-block rounded-xl px-2.5 py-[3px] text-[13px] font-bold whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
}

export function StatusBadge({ status, publishAt }: { status: SeriesStatus; publishAt?: string | null }) {
  if (status === 'live') return <Badge tone="green">Live</Badge>;
  if (status === 'draft') return <Badge tone="amber">Draft</Badge>;
  if (!publishAt) return <Badge tone="blue">Scheduled</Badge>;
  const { date, time } = toIst(publishAt);
  const day = new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return <Badge tone="blue">Scheduled · {day}, {time} IST</Badge>;
}

export function MuxBadge({ status }: { status: MuxStatus }) {
  switch (status) {
    case 'ready':
      return <Badge tone="green">Ready</Badge>;
    case 'transcoding':
      return <Badge tone="blue">Transcoding</Badge>;
    case 'uploading':
      return <Badge tone="blue">Uploading</Badge>;
    case 'failed':
      return <Badge tone="red">Failed</Badge>;
    default:
      return <Badge tone="grey">Not uploaded</Badge>;
  }
}

/** Error / empty / loading line for a data section. */
export function Notice({ tone = 'muted', children }: { tone?: 'muted' | 'error' | 'ok'; children: ReactNode }) {
  const cls = tone === 'error' ? 'bg-[#FDE2E6] text-[#9E1F2F]' : tone === 'ok' ? 'bg-[#DDF5E8] text-[#11613A]' : 'bg-card text-muted-2 ring-1 ring-line';
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-[10px] px-3.5 py-2.5 text-sm font-medium ${cls}`}>{children}</p>;
}

export function PageTitle({ children, actions, back }: { children: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-1">
        {back}
        <h1 className="text-[28px] font-bold">{children}</h1>
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </div>
  );
}

export const th = 'border-b border-line px-2 py-3 text-left text-[13px] font-semibold text-muted first:pl-4 last:pr-4';
export const td = 'border-b border-line-soft px-2 py-2.5 first:pl-4 last:pr-4';
