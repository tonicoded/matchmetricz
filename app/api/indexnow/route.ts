import { NextResponse } from 'next/server';
import sitemap from '@/app/sitemap';
import { INDEXNOW_KEY, SITE_URL, absolute } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Tells Bing, Yandex, Seznam and Naver (everyone on IndexNow) which pages
 *  exist right now, so new fixtures are crawled the day they are published
 *  rather than whenever a crawler next wanders by.
 *
 *  Called daily by the Vercel cron in vercel.json. When CRON_SECRET is set,
 *  Vercel sends it as a bearer token and nobody else can trigger this. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (SITE_URL.includes('localhost')) {
    return NextResponse.json({ skipped: 'local site URL' });
  }

  const entries = await sitemap();
  const urlList = entries.map((entry) => entry.url).slice(0, 10_000);
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(SITE_URL).host,
      key: INDEXNOW_KEY,
      keyLocation: absolute(`/${INDEXNOW_KEY}.txt`),
      urlList,
    }),
  });

  return NextResponse.json({ submitted: urlList.length, status: response.status }, { status: response.ok ? 200 : 502 });
}
