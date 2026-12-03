import { Suspense } from 'react';
import { SERIES } from '@drama/shared';
import { SeriesEditor } from '@/components/SeriesEditor';

// Prerender the known catalog (and the "new" form); other ids render on request.
export function generateStaticParams() {
  return [{ id: 'new' }, ...SERIES.map((s) => ({ id: s.id }))];
}

export default function SeriesPage({ params }: PageProps<'/series/[id]'>) {
  return (
    <Suspense fallback={<p className="text-muted">Loading series…</p>}>
      {params.then(({ id }) => (
        <SeriesEditor id={id} />
      ))}
    </Suspense>
  );
}
