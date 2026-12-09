/** Keeps the caches warm.
 *
 *  Nothing is stored anywhere, so this is not an ingestion job: it simply asks
 *  for the expensive things — a fitted model per league, the Elo table and the
 *  track record — so they land in the Data Cache before a visitor needs them.
 *
 *  Vercel Cron calls this once a day, which is the most the free plan allows
 *  and matches how often the training data actually changes. */

import { LEAGUES } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { contextFor, upcomingMatches } from '@/lib/model/engine';
import { trackRecord } from '@/lib/model/track-record';
import { allNews } from '@/lib/providers/news';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  // Vercel sends this header on cron invocations. When CRON_SECRET is set we
  // require it, so the endpoint cannot be used to drive up our own traffic.
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const started = Date.now();
  const warmed: Record<string, string> = {};

  await Promise.all(
    LEAGUES.map(async (config) => {
      const context = await soft(() => contextFor(config.id), null, `warm ${config.id}`);
      warmed[config.id] = context ? `${context.fit.matches} matches fitted` : 'unavailable';
    }),
  );

  const [fixtures, record] = await Promise.all([
    soft(() => upcomingMatches(7), [], 'warm fixtures'),
    soft(() => trackRecord(), null, 'warm track record'),
    soft(() => allNews(40), [], 'warm news'),
  ]);

  return NextResponse.json(
    {
      ok: true,
      ms: Date.now() - started,
      fixtures: fixtures.length,
      trackRecordMatches: record?.overall.matches ?? 0,
      leagues: warmed,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
