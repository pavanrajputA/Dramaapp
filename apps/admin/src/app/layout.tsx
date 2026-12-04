import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { AuthGate } from '@/components/AuthGate';
import './globals.css';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });

export const metadata: Metadata = {
  title: '[App name] Admin',
  description: 'Publish series, set prices, and manage user coins.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
