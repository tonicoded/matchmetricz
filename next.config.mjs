/** Maintenance mode: every URL serves the static public/maintenance.html,
 *  the landing page for the app (its files live in public/landing). The site code stays untouched so the
 *  model and pages can be reused in the apps; set this to false to bring the
 *  full site back. A static file costs no function CPU on Vercel. */
const MAINTENANCE = true;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'a.espncdn.com' },
      { protocol: 'https', hostname: '**.espncdn.com' },
      { protocol: 'https', hostname: 'r2.thesportsdb.com' },
      { protocol: 'https', hostname: 'www.thesportsdb.com' },
    ],
  },
  async rewrites() {
    if (!MAINTENANCE) return [];
    return {
      beforeFiles: [
        { source: '/', destination: '/maintenance.html' },
        { source: '/:page(privacy|terms)', destination: '/landing/:page.html' },
        { source: '/:path((?!maintenance\\.html$|logo\\.png$|landing/).*)', destination: '/maintenance.html' },
      ],
    };
  },
  async redirects() {
    if (MAINTENANCE) return [];
    return [{ source: '/about-data', destination: '/terms', permanent: true }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ];
  },
};
export default nextConfig;
