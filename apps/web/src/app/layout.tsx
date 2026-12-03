import type { Metadata, Viewport } from 'next';
import { Mukta, Poppins } from 'next/font/google';
import { LangSync } from '@/components/ui';
import './globals.css';

// Poppins for headings, Mukta for body text (Mukta covers Devanagari).
const poppins = Poppins({ subsets: ['latin', 'devanagari'], weight: ['500', '600', '700', '800'], variable: '--font-poppins' });
const mukta = Mukta({ subsets: ['latin', 'devanagari'], weight: ['400', '500', '600', '700'], variable: '--font-mukta' });

export const metadata: Metadata = {
  title: { default: '[App name] – Short Indian dramas', template: '%s · [App name]' },
  description: 'Short Indian drama series, about one minute per episode. First 10 episodes free.',
};

export const viewport: Viewport = { themeColor: '#120E17' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${poppins.variable} ${mukta.variable}`}>
      <body className="flex min-h-screen flex-col bg-bg text-white">
        <LangSync />
        {children}
      </body>
    </html>
  );
}
