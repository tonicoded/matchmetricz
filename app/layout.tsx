import type { Metadata, Viewport } from 'next';
import { Archivo, Inter } from 'next/font/google';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import { JsonLd } from '@/components/JsonLd';
import { organizationLd, SITE_URL, websiteLd } from '@/lib/seo';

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
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'MatchMetricz · Football Predictions, Explained',
    template: '%s · MatchMetricz',
  },
  description:
    'Free football predictions for the Premier League, Champions League, LaLiga, Serie A, Bundesliga, Ligue 1 and Eredivisie: win, draw and loss chances, likeliest scores, over/under and BTTS, with the reasoning behind every number.',
  applicationName: 'MatchMetricz',
  keywords: [
    'football predictions',
    'soccer predictions',
    'match predictions',
    'football tips',
    'correct score predictions',
    'over 2.5 goals predictions',
    'both teams to score',
    'Premier League predictions',
    'Champions League predictions',
    'LaLiga predictions',
    'Serie A predictions',
    'Bundesliga predictions',
    'Ligue 1 predictions',
    'Eredivisie predictions',
    'expected goals',
    'Dixon-Coles',
    'Elo ratings',
  ],
  category: 'sports',
  creator: 'MatchMetricz',
  publisher: 'MatchMetricz',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'MatchMetricz · Football Predictions, Explained',
    description:
      'Win chances, likeliest scores and the reasons behind them, for every match in Europe’s biggest competitions.',
    type: 'website',
    siteName: 'MatchMetricz',
    locale: 'en_GB',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MatchMetricz · Football Predictions, Explained',
    description: 'Win chances, likeliest scores and the reasons behind them, for every match in Europe’s biggest competitions.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
  // Paste the tokens from Google Search Console and Bing Webmaster Tools into
  // these env vars; nothing is emitted until they are set.
  verification: {
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : {}),
    ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { other: { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } } : {}),
  },
  formatDetection: { telephone: false, address: false, email: false },
  icons: { icon: '/logo.png', apple: '/logo.png' },
};

export const viewport: Viewport = {
  themeColor: '#0B0F0C',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${display.variable}`}>
      <body className="min-h-svh antialiased">
        <JsonLd nodes={[organizationLd(), websiteLd()]} />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
