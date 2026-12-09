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
    default: 'MatchMetricz — Football Intelligence. Powered by Data.',
    template: '%s · MatchMetricz',
  },
  description:
    'Win, draw and loss probabilities for European football, built from a time-weighted Dixon-Coles goals model, Elo strength, form and market prices. Every prediction shows its reasoning, and the accuracy is published.',
  applicationName: 'MatchMetricz',
  openGraph: {
    title: 'MatchMetricz — Football Intelligence. Powered by Data.',
    description:
      'Probabilities, predicted scorelines and a plain-language "why" for every fixture in Europe’s top leagues.',
    type: 'website',
    siteName: 'MatchMetricz',
  },
  robots: { index: true, follow: true },
  icons: { icon: '/logo.png', apple: '/logo.png' },
};

export const viewport: Viewport = {
  themeColor: '#010200',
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
