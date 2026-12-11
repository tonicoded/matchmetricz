import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MatchMetricz · Football Predictions, Explained',
    short_name: 'MatchMetricz',
    description: 'Win chances, likeliest scores and the reasoning behind every football prediction.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0F0C',
    theme_color: '#0B0F0C',
    categories: ['sports', 'news'],
    icons: [{ src: '/logo.png', sizes: 'any', type: 'image/png' }],
  };
}
