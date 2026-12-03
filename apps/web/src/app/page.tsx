import { Suspense } from 'react';
import { Footer, Header } from '@/components/Header';
import { HomeView } from './HomeView';

export default function HomePage() {
  return (
    <>
      <Header />
      {/* HomeView reads ?q= (search) from the URL, so it renders inside a Suspense boundary. */}
      <Suspense fallback={<div className="min-h-[60vh]" />}>
        <HomeView />
      </Suspense>
      <Footer />
    </>
  );
}
