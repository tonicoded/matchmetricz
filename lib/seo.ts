/** Everything a search engine reads that a visitor does not: canonical URLs,
 *  readable slugs and schema.org structured data.
 *
 *  One file, so the address of the site and the shape of a match URL are
 *  decided in exactly one place. */

import { transliterate } from './providers/names';
import type { LeagueId, Match, Prediction } from './types';
import { league as leagueConfig, LEAGUES } from './config/leagues';

/** The public origin. Set NEXT_PUBLIC_SITE_URL on a preview or a different
 *  domain; production falls back to the real one, on www because the bare domain
 *  308s there. No trailing slash. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.matchmetricz.com').replace(/\/+$/, '');
export const SITE_NAME = 'MatchMetricz';

/** IndexNow key. Public by design: the protocol proves ownership by serving
 *  the same key at /<key>.txt, which is in /public. */
export const INDEXNOW_KEY = '4c8ef90786d4ad817efb082ae9838394';
export const SITE_TAGLINE = 'Football predictions, explained';

export function absolute(path = '/'): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/** "Paris Saint-Germain" → "paris-saint-germain". Accents folded, not dropped. */
export function slugify(text: string): string {
  return transliterate(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** The match URL segment: the source id, then the fixture in words.
 *  `401884704-hamburg-sv-vs-schalke-04`. The id leads so the page can always
 *  recover it, whatever happens to the words after it. */
export function matchSegment(match: Pick<Match, 'id' | 'home' | 'away'>): string {
  const words = slugify(`${match.home.name} vs ${match.away.name}`);
  return words ? `${match.id}-${words}` : match.id;
}

export function matchPath(match: Pick<Match, 'id' | 'leagueId' | 'home' | 'away'>): string {
  return `/match/${match.leagueId}/${matchSegment(match)}`;
}

/** The source id out of a URL segment. Old links with a bare id still work. */
export function idFromSegment(segment: string): string {
  const decoded = decodeURIComponent(segment);
  const lead = /^(\d+)(?:-|$)/.exec(decoded);
  return lead ? lead[1] : decoded;
}

export function leaguePath(leagueId: LeagueId): string {
  return `/leagues/${leagueId}`;
}

/* ------------------------------------------------------------ copywriting */

const pc = (v: number) => `${Math.round(v * 100)}%`;

function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** "Hamburg SV vs Schalke 04 Prediction & Preview · Bundesliga, 11 Dec 2026" */
export function matchTitle(match: Match): string {
  const config = leagueConfig(match.leagueId);
  const kind = match.state === 'post' ? 'Result & Analysis' : 'Prediction & Preview';
  return `${match.home.name} vs ${match.away.name} ${kind} · ${config?.shortName ?? ''}, ${dateLabel(match.kickoff)}`;
}

/** The snippet under the title in a result: the numbers themselves, so a
 *  searcher gets the answer and a reason to click for the why. */
export function matchDescription(match: Match, prediction?: Prediction): string {
  const config = leagueConfig(match.leagueId);
  const head = `${match.home.name} vs ${match.away.name}, ${config?.name ?? 'football'} on ${dateLabel(match.kickoff)}.`;
  if (!prediction) {
    return `${head} Win, draw and loss probabilities, likeliest score, goals markets and the reasoning behind every number.`;
  }
  const p = prediction.probabilities;
  const score = `${prediction.predictedScore.home}-${prediction.predictedScore.away}`;
  const result =
    match.state === 'post' && match.score ? ` Final score ${match.score.home}-${match.score.away}.` : '';
  return `${head}${result} Model: ${match.home.shortName} ${pc(p.home)}, draw ${pc(p.draw)}, ${match.away.shortName} ${pc(p.away)}. Likeliest score ${score}, over 2.5 goals ${pc(prediction.over25)}, both teams to score ${pc(prediction.btts)}. See why.`;
}

/* -------------------------------------------------------- structured data */

type Json = Record<string, unknown>;

export function organizationLd(): Json {
  return {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: absolute('/logo.png') },
    description:
      'Explainable football predictions for Europe’s top competitions, built on a Dixon-Coles goals model, Elo ratings, form and market prices.',
  };
}

export function websiteLd(): Json {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_NAME,
    description: SITE_TAGLINE,
    inLanguage: 'en',
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/matches?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]): Json {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absolute(item.path),
    })),
  };
}

const STATUS: Record<Match['state'], string> = {
  pre: 'https://schema.org/EventScheduled',
  live: 'https://schema.org/EventScheduled',
  post: 'https://schema.org/EventScheduled',
  postponed: 'https://schema.org/EventPostponed',
};

function teamLd(team: Match['home']): Json {
  return {
    '@type': 'SportsTeam',
    name: team.name,
    sport: 'Football',
    ...(team.crest ? { logo: team.crest, image: team.crest } : {}),
  };
}

export function sportsEventLd(match: Match, options: { venue?: string; prediction?: Prediction } = {}): Json {
  const config = leagueConfig(match.leagueId);
  const url = absolute(matchPath(match));
  const start = new Date(match.kickoff);
  const end = new Date(start.getTime() + 115 * 60_000);
  return {
    '@type': 'SportsEvent',
    '@id': `${url}#event`,
    name: `${match.home.name} vs ${match.away.name}`,
    description: matchDescription(match, options.prediction),
    url,
    // Next serves the share card under a hashed name, so the event points at
    // the crests, which are stable.
    image: [match.home.crest, match.away.crest].filter(Boolean),
    sport: 'Football',
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    eventStatus: STATUS[match.state],
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    homeTeam: teamLd(match.home),
    awayTeam: teamLd(match.away),
    competitor: [teamLd(match.home), teamLd(match.away)],
    location: {
      '@type': 'Place',
      name: options.venue || `${match.home.name} home ground`,
      ...(config ? { address: { '@type': 'PostalAddress', addressCountry: config.country } } : {}),
    },
    organizer: { '@type': 'SportsOrganization', name: config?.name ?? 'Football', sport: 'Football' },
    superEvent: config ? { '@type': 'SportsEvent', name: config.name, url: absolute(leaguePath(match.leagueId)) } : undefined,
  };
}

export function itemListLd(name: string, matches: Match[]): Json {
  return {
    '@type': 'ItemList',
    name,
    numberOfItems: matches.length,
    itemListElement: matches.map((match, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: absolute(matchPath(match)),
      name: `${match.home.name} vs ${match.away.name}`,
    })),
  };
}

export function faqLd(entries: { q: string; a: string }[]): Json {
  return {
    '@type': 'FAQPage',
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.q,
      acceptedAnswer: { '@type': 'Answer', text: entry.a },
    })),
  };
}

/** One graph per page, so the entities can reference each other by @id. */
export function graph(...nodes: (Json | null | undefined)[]): string {
  const data = { '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) };
  // `<` escaped so a team name can never close the script tag.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export const LEAGUE_KEYWORDS: Record<LeagueId, string[]> = Object.fromEntries(
  LEAGUES.map((l) => [l.id, [`${l.name} predictions`, `${l.shortName} tips`, `${l.shortName} table`, `${l.shortName} fixtures`, `${l.shortName} odds`]]),
) as Record<LeagueId, string[]>;
