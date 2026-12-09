/** Football news from as many free feeds as we can reach.
 *
 *  ESPN's news endpoint gives us editorial with images; Google News RSS widens
 *  it to every publisher indexing that league; the direct RSS feeds give us
 *  sources Google sometimes buries. Everything is de-duplicated by title. */

import type { LeagueId, NewsItem } from '../types';
import { LEAGUES, requireLeague } from '../config/leagues';
import { fetchText, soft } from './http';
import { news as espnNews } from './espn';

/** Publisher feeds that are free, reachable and actually football-only.
 *  Verified by `npm run probe`; a feed that starts 403-ing just drops out. */
const GLOBAL_FEEDS: { url: string; source: string }[] = [
  { url: 'https://feeds.bbci.co.uk/sport/football/rss.xml', source: 'BBC Sport' },
  { url: 'https://www.skysports.com/rss/12040', source: 'Sky Sports' },
  { url: 'https://e00-marca.uecdn.es/rss/en/football.xml', source: 'MARCA' },
  { url: 'https://www.90min.com/posts.rss', source: '90min' },
  { url: 'https://www.football365.com/feed', source: 'Football365' },
];

/** Per-league feeds, on top of ESPN and a league-specific Google News query. */
const LEAGUE_FEEDS: Partial<Record<LeagueId, { url: string; source: string }[]>> = {
  eredivisie: [
    { url: 'https://www.nu.nl/rss/Sport', source: 'NU.nl' },
    { url: 'https://www.voetbalprimeur.nl/rss/', source: 'VoetbalPrimeur' },
  ],
  'premier-league': [{ url: 'https://www.skysports.com/rss/11661', source: 'Sky Sports' }],
  'la-liga': [{ url: 'https://e00-marca.uecdn.es/rss/en/football/primera-division.xml', source: 'MARCA' }],
  bundesliga: [],
  'serie-a': [],
  'ligue-1': [],
  'champions-league': [
    { url: 'https://e00-marca.uecdn.es/rss/en/football/champions-league.xml', source: 'MARCA' },
  ],
};

/** Headlines that are clearly a different sport, which the wide Google News
 *  query occasionally drags in. */
const OFF_TOPIC =
  /\b(nfl|nba|mlb|nhl|college football|cfb|quarterback|touchdown|home run|golf|tennis|cricket|rugby|nascar|ufc|boxing|wnba|formula 1|f1 |darts|snooker|fight night|heavyweight|grand prix|wielrennen|schaatsen)\b/i;

/** Publisher-wide promos that leak into a section feed — a broadcaster's
 *  football RSS will now and then carry a trail for a drama or a podcast.
 *  Matching on the article's own URL section is more reliable than guessing
 *  from the words in a headline. */
const OFF_SECTION =
  /\/(culture|entertainment|arts|tv|film|movies|music|books|food|recipes|travel|weather|politics|business|iplayer|podcasts|programmes)\//i;

/** Another sport, named by the article's own URL.
 *
 *  Several of these feeds are a publisher's whole sports desk rather than a
 *  football desk — NU.nl files darts under `/sport-overig/`, Sky parks
 *  cross-sport clips under `/watch/video/`. The path is what the publisher
 *  actually believes the piece is about, so it beats guessing from the
 *  headline: "Lewis vs Bruno! Calzaghe's stunning round" contains no sport
 *  word at all. */
const OTHER_SPORT =
  /\/(sport-overig|formule-1|formula-?1|boxing|cricket|rugby-union|rugby-league|rugby|tennis|golf|darts|snooker|cycling|wielrennen|nfl|nba|mlb|nhl|olympics|athletics|motorsport|motogp|basketball|baseball|hockey|racing)\//i;

/** Cross-sport video and gallery hubs, which carry no sport in their path. */
const OFF_FORMAT = /\/(watch\/video|video\/watch|photos)\//i;

/* ------------------------------------------------------------- RSS parsing */

function decodeEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&')
    .trim();
}

function tag(block: string, name: string): string | undefined {
  const match = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(block);
  return match ? decodeEntities(match[1]) : undefined;
}

function attr(block: string, name: string, attribute: string): string | undefined {
  const match = new RegExp(`<${name}[^>]*\\b${attribute}="([^"]+)"`, 'i').exec(block);
  return match ? decodeEntities(match[1]) : undefined;
}

function stripHtml(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const text = decodeEntities(value.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  return text.length ? text.slice(0, 220) : undefined;
}

export function parseRss(xml: string, fallbackSource: string, leagueId?: LeagueId): NewsItem[] {
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
  const items: NewsItem[] = [];
  for (const block of blocks) {
    const rawTitle = tag(block, 'title');
    if (!rawTitle) continue;
    const link = tag(block, 'link') || attr(block, 'link', 'href') || tag(block, 'guid');
    if (!link || !/^https?:/i.test(link)) continue;

    // Google News appends " - Publisher" to every headline and also carries a
    // <source> tag. Only trust the dash split when that tag confirms it, or a
    // hyphenated headline turns into a nonsense publisher name.
    const sourceTag = tag(block, 'source');
    const dashSplit = /^(.*\S)\s+-\s+([^-]{2,40})$/.exec(rawTitle);
    const source = sourceTag || fallbackSource;
    const title = sourceTag && dashSplit && dashSplit[2].trim() === sourceTag.trim() ? dashSplit[1] : rawTitle;

    const published =
      tag(block, 'pubDate') || tag(block, 'published') || tag(block, 'updated') || tag(block, 'dc:date');
    const date = published ? new Date(published) : new Date();

    const image =
      attr(block, 'media:content', 'url') ||
      attr(block, 'media:thumbnail', 'url') ||
      attr(block, 'enclosure', 'url') ||
      /<img[^>]+src="([^"]+)"/i.exec(block)?.[1];

    items.push({
      id: `${source}:${link}`,
      title: title.trim(),
      url: link,
      source: source.trim(),
      publishedAt: Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString(),
      image: image && /^https?:/i.test(image) ? image : undefined,
      description: stripHtml(tag(block, 'description') || tag(block, 'summary')),
      leagueId,
    });
  }
  return items;
}

async function readFeed(url: string, source: string, leagueId?: LeagueId): Promise<NewsItem[]> {
  const xml = await fetchText(url, {
    source: `RSS ${source}`,
    revalidate: 900,
    timeoutMs: 10_000,
    headers: { accept: 'application/rss+xml, application/xml, text/xml, */*' },
  });
  return parseRss(xml, source, leagueId);
}

/** UK edition on purpose: in a US edition "football" returns the NFL and
 *  college gridiron, which is not the sport this app is about. */
function googleNewsUrl(query: string): string {
  const q = encodeURIComponent(`${query} when:7d`);
  return `https://news.google.com/rss/search?q=${q}&hl=en-GB&gl=GB&ceid=GB:en`;
}

/* --------------------------------------------------------------- de-duping */

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70);
}

/** Exported for tests: the off-topic rules are the whole reason the feed is
 *  readable, and they only break silently. */
export function dedupe(items: NewsItem[]): NewsItem[] {
  const seen = new Map<string, NewsItem>();
  for (const item of items) {
    const key = normalizeTitle(item.title);
    if (!key) continue;
    if (OFF_TOPIC.test(item.title)) continue;
    if (OFF_SECTION.test(item.url) || OTHER_SPORT.test(item.url) || OFF_FORMAT.test(item.url)) continue;
    const existing = seen.get(key);
    // Keep whichever copy carries an image, then whichever is newer.
    if (!existing || (!existing.image && item.image) || item.publishedAt > existing.publishedAt) {
      seen.set(key, existing?.image && !item.image ? { ...item, image: existing.image } : item);
    }
  }
  return [...seen.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Headlines for one league, from ESPN plus every feed we have for it. */
export async function leagueNews(leagueId: LeagueId, limit = 24): Promise<NewsItem[]> {
  const config = requireLeague(leagueId);
  const feeds = LEAGUE_FEEDS[leagueId] ?? [];
  const sources = await Promise.all([
    soft(() => espnNews(leagueId, 16), [], `espn news ${leagueId}`),
    soft(() => readFeed(googleNewsUrl(config.newsQuery), 'Google News', leagueId), [], `google news ${leagueId}`),
    ...feeds.map((feed) => soft(() => readFeed(feed.url, feed.source, leagueId), [], `rss ${feed.source}`)),
  ]);
  return dedupe(sources.flat()).slice(0, limit);
}

/** The cross-league feed used on the dashboard and the news page. */
export async function allNews(limit = 40): Promise<NewsItem[]> {
  const sources = await Promise.all([
    ...LEAGUES.map((config) => soft(() => espnNews(config.id, 8), [], `espn news ${config.id}`)),
    ...GLOBAL_FEEDS.map((feed) => soft(() => readFeed(feed.url, feed.source), [], `rss ${feed.source}`)),
    soft(() => readFeed(googleNewsUrl('football soccer transfer news'), 'Google News'), [], 'google news global'),
  ]);
  return dedupe(sources.flat()).slice(0, limit);
}

/** Headlines mentioning either club, for the match page. */
export async function matchNews(home: string, away: string, limit = 6): Promise<NewsItem[]> {
  const query = `"${home}" OR "${away}" football`;
  const items = await soft(() => readFeed(googleNewsUrl(query), 'Google News'), [], 'match news');
  return dedupe(items).slice(0, limit);
}

export const NEWS_SOURCES = [
  'ESPN',
  'Google News (aggregating every indexed publisher)',
  ...GLOBAL_FEEDS.map((f) => f.source),
  ...Object.values(LEAGUE_FEEDS).flat().map((f) => f!.source),
].filter((value, index, all) => all.indexOf(value) === index);
