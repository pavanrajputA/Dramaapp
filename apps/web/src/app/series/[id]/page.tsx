import { SERIES } from '@drama/shared';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Footer, Header } from '@/components/Header';
import { WatchView } from './WatchView';

// The bundled catalog is prerendered; series published later from the admin load in the browser.
export async function generateStaticParams() {
  return SERIES.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: PageProps<'/series/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const s = SERIES.find((x) => x.id === id);
  return s ? { title: s.title.en, description: s.hook.en } : {};
}

export default async function SeriesPage({ params }: PageProps<'/series/[id]'>) {
  const { id } = await params;
  return (
    <>
      <Header />
      <Suspense fallback={<div className="min-h-[80vh]" />}>
        <WatchView seriesId={id} />
      </Suspense>
      <Footer />
    </>
  );
}
