import type { Metadata, Viewport } from 'next';
import { Archivo, Inter } from 'next/font/google';
import './globals.css';

const ui = Inter({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
});

/** Display face.
 *
 *  Archivo at 800/900 italic: a wide, squared grotesque with the same forward
 *  lean as the logo's M. Condensed faces looked like a sports-ticker cliché
 *  next to the wordmark; this one carries the headline without shouting. */
const display = Archivo({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://matchmetricz.com'),
  title: {
    default: 'MatchMetricz · Who wins, how likely, and why',
    template: '%s · MatchMetricz',
  },
  description:
    'Win, draw and loss chances for European football, from a time-weighted Dixon-Coles goals model, Elo strength, recent form and market prices. Every number shows its working.',
  applicationName: 'MatchMetricz',
  openGraph: {
    title: 'MatchMetricz · Who wins, how likely, and why',
    description:
      'Chances, predicted scores and the reasons behind them, for every match in Europe’s biggest leagues.',
    type: 'website',
    siteName: 'MatchMetricz',
  },
  robots: { index: true, follow: true },
  icons: { icon: '/logo.png', apple: '/logo.png' },
};

export const viewport: Viewport = {
  themeColor: '#000100',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${display.variable}`}>
      <body className="min-h-svh antialiased">{children}</body>
    </html>
  );
}
