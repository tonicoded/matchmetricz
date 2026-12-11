import type { MetadataRoute } from 'next';
import { absolute, SITE_URL } from '@/lib/seo';

/** Everything public is crawlable. The JSON API is for the app, not for
 *  search results. /_next/ stays open on purpose: Google renders pages and
 *  needs the scripts and styles to do it. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }],
    sitemap: absolute('/sitemap.xml'),
    host: SITE_URL,
  };
}
