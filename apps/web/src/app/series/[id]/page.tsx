import { SERIES } from '@drama/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Footer, Header } from '@/components/Header';
import { WatchView } from './WatchView';

// Every series in the catalog is prerendered; the episode (?ep=) is read in the browser.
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
  const series = SERIES.find((s) => s.id === id);
  if (!series) notFound();
  return (
    <>
      <Header />
      <Suspense fallback={<div className="min-h-[80vh]" />}>
        <WatchView seriesId={series.id} />
      </Suspense>
      <Footer />
    </>
  );
}
