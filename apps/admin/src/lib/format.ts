/** Pure types and formatting helpers – safe to import from server and client components. */

export type SeriesStatus = 'draft' | 'scheduled' | 'live';
export type MuxStatus = 'waiting' | 'uploading' | 'transcoding' | 'ready' | 'failed';

export const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });

export const formatLength = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** ISO instant → { date: 'YYYY-MM-DD', time: 'HH:MM' } in IST. */
export function toIst(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: '', time: '19:00' };
  const d = new Date(new Date(iso).getTime() + 330 * 60_000);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
}

/** IST date + time → ISO instant (IST is UTC+05:30). */
export const fromIst = (date: string, time: string) => new Date(`${date}T${time || '00:00'}:00+05:30`).toISOString();
