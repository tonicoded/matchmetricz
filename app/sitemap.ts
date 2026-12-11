import type { MetadataRoute } from 'next';
import { LEAGUES } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { scoreboardRange } from '@/lib/providers/espn';
import { absolute, leaguePath, matchPath } from '@/lib/seo';
import type { Match } from '@/lib/types';
import { clubDirectory, teamPath } from '@/lib/teams';

/** Rebuilt hourly: fixtures are added days ahead and results land every
 *  evening, and a sitemap that lags those is a sitemap Google stops trusting. */
export const revalidate = 3600;

const DAY = 86_400_000;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const from = new Date(now.getTime() - 7 * DAY);
  const to = new Date(now.getTime() + 14 * DAY);

  const [batches, clubs] = await Promise.all([
    Promise.all(
    LEAGUES.map((config) => soft(() => scoreboardRange(config.id, from, to), [] as Match[], `sitemap ${config.id}`)),
    ),
    soft(() => clubDirectory(), new Map(), 'sitemap clubs'),
  ]);
  const seen = new Set<string>();
  const matches = batches.flat().filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));

  const pages: MetadataRoute.Sitemap = [
    { url: absolute('/'), lastModified: now, changeFrequency: 'hourly', priority: 1 },
    { url: absolute('/predictions'), lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: absolute('/matches'), lastModified: now, changeFrequency: 'hourly', priority: 0.8 },
    { url: absolute('/title-race'), lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: absolute('/value'), lastModified: now, changeFrequency: 'hourly', priority: 0.7 },
    { url: absolute('/leagues'), lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: absolute('/scanner'), lastModified: now, changeFrequency: 'daily', priority: 0.6 },
    { url: absolute('/news'), lastModified: now, changeFrequency: 'hourly', priority: 0.6 },
    { url: absolute('/terms'), changeFrequency: 'yearly', priority: 0.2 },
    { url: absolute('/privacy'), changeFrequency: 'yearly', priority: 0.2 },
    { url: absolute('/coach'), changeFrequency: 'monthly', priority: 0.3 },
    ...LEAGUES.map((config) => ({
      url: absolute(leaguePath(config.id)),
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: 0.9,
    })),
  ];

  const fixtures: MetadataRoute.Sitemap = matches.map((match) => {
    const kickoff = new Date(match.kickoff).getTime();
    const soon = Math.abs(kickoff - now.getTime()) < 3 * DAY;
    return {
      url: absolute(matchPath(match)),
      // A fixture's page changes as kick-off nears (prices, line-ups) and
      // stops changing once it is played.
      lastModified: match.state === 'post' ? new Date(Math.min(kickoff + 2 * 3_600_000, now.getTime())) : now,
      changeFrequency: match.state === 'post' ? ('weekly' as const) : soon ? ('hourly' as const) : ('daily' as const),
      priority: match.state === 'post' ? 0.5 : soon ? 0.8 : 0.7,
    };
  });

  const teams: MetadataRoute.Sitemap = [...clubs.values()].map((club) => ({
    url: absolute(teamPath(club.team)),
    lastModified: now,
    changeFrequency: 'daily' as const,
    priority: 0.8,
  }));

  return [...pages, ...teams, ...fixtures];
}
