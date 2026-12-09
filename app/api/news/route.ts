/** Headlines, aggregated across ESPN, Google News and publisher feeds.
 *  GET /api/news?league=eredivisie&limit=30 */

import { allNews, leagueNews, NEWS_SOURCES } from '@/lib/providers/news';
import { intParam, ok } from '@/lib/api';
import { isLeagueId } from '@/lib/config/leagues';

export const revalidate = 900;
export const maxDuration = 60;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const limit = intParam(params, 'limit', 30, 1, 60);
  const requested = params.get('league');
  const items =
    requested && isLeagueId(requested) ? await leagueNews(requested, limit) : await allNews(limit);
  return ok({ count: items.length, sources: NEWS_SOURCES, items }, 900);
}
