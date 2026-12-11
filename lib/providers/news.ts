/** Football news from as many free feeds as we can reach.
 *
 *  ESPN's news endpoint gives us editorial with images; Google News RSS widens
 *  it to every publisher indexing that league; the direct RSS feeds give us
 *  sources Google sometimes buries. Everything is de-duplicated by title. */

import type { LeagueId, NewsItem } from '../types';

interface Feed {
  url: string;
  source: string;
}
import { LEAGUES, requireLeague } from '../config/leagues';
import { fetchText, soft } from './http';
import { news as espnNews } from './espn';

/** Publisher feeds that are free, reachable and actually football-only.
 *  Verified by `npm run probe`; a feed that starts 403-ing just drops out.
 *
 *  Every feed listed here was checked for one thing besides reachability: that
 *  it carries a picture per item. A headline without one is a grey rectangle
 *  in a feed that is meant to be looked at. */
const GLOBAL_FEEDS: Feed[] = [
  { url: 'https://feeds.bbci.co.uk/sport/football/rss.xml', source: 'BBC Sport' },
  { url: 'https://www.skysports.com/rss/12040', source: 'Sky Sports' },
  { url: 'https://e00-marca.uecdn.es/rss/en/football.xml', source: 'MARCA' },
  { url: 'https://www.90min.com/posts.rss', source: '90min' },
  { url: 'https://www.football365.com/feed', source: 'Football365' },
  { url: 'https://www.fourfourtwo.com/feeds/all', source: 'FourFourTwo' },
];

/** Per-league feeds, on top of ESPN and a league-specific Google News query.
 *
 *  The BBC publishes one of these per competition and attaches a picture to
 *  every item, which is why each league leads with it. Before this list
 *  existed a filtered feed was mostly Google News, and Google News RSS carries
 *  no image at all — measured on 2026-12-10, La Liga came back 4 pictures in
 *  36 headlines, Ligue 1 one in 36. */
const LEAGUE_FEEDS: Record<LeagueId, Feed[]> = {
  'premier-league': [
    { url: 'https://feeds.bbci.co.uk/sport/football/premier-league/rss.xml', source: 'BBC Sport' },
    { url: 'https://www.skysports.com/rss/11661', source: 'Sky Sports' },
  ],
  'champions-league': [
    { url: 'https://feeds.bbci.co.uk/sport/football/champions-league/rss.xml', source: 'BBC Sport' },
    { url: 'https://e00-marca.uecdn.es/rss/en/football/champions-league.xml', source: 'MARCA' },
  ],
  'la-liga': [
    { url: 'https://feeds.bbci.co.uk/sport/football/spanish-la-liga/rss.xml', source: 'BBC Sport' },
    { url: 'https://www.football-espana.net/feed', source: 'Football España' },
  ],
  'serie-a': [
    { url: 'https://feeds.bbci.co.uk/sport/football/italian-serie-a/rss.xml', source: 'BBC Sport' },
    { url: 'https://football-italia.net/feed', source: 'Football Italia' },
  ],
  bundesliga: [
    { url: 'https://feeds.bbci.co.uk/sport/football/german-bundesliga/rss.xml', source: 'BBC Sport' },
    { url: 'https://www.bundesliga.com/en/bundesliga/news/rss', source: 'Bundesliga' },
  ],
  'ligue-1': [
    { url: 'https://feeds.bbci.co.uk/sport/football/french-ligue-one/rss.xml', source: 'BBC Sport' },
    // The BBC files about a dozen Ligue 1 stories at a time, which is not a
    // page. RMC is the only French feed of the five tried that both answers
    // our user agent and attaches a picture — L'Équipe 403s, the rest 404.
    { url: 'https://rmcsport.bfmtv.com/rss/football/ligue-1/', source: 'RMC Sport' },
  ],
  eredivisie: [
    { url: 'https://www.nu.nl/rss/Sport', source: 'NU.nl' },
    { url: 'https://www.voetbalprimeur.nl/rss/', source: 'VoetbalPrimeur' },
  ],
  'europa-league': [
    { url: 'https://feeds.bbci.co.uk/sport/football/europa-league/rss.xml', source: 'BBC Sport' },
    { url: 'https://e00-marca.uecdn.es/rss/en/football/europa-league.xml', source: 'MARCA' },
  ],
  // No pictured feed found for these three; ESPN and Google News carry them.
  'conference-league': [],
  championship: [
    { url: 'https://feeds.bbci.co.uk/sport/football/championship/rss.xml', source: 'BBC Sport' },
  ],
  'primeira-liga': [],
  'super-lig': [],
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

/** Trade press. A wide Google News query for a competition returns a steady
 *  trickle of broadcast-rights and set-top-box stories, because a league's
 *  name appears in every one of them. They are real journalism about a real
 *  industry, and nobody opening a football app is looking for them. */
const TRADE_PRESS =
  /\b(broadband tv news|advanced television|telecompaper|techradar|sportspro|insider sport|digital tv|rapid tv|ott|football finance|tvguide)\b/i;

/** A headline we cannot show. The feed and the interface are in English, and
 *  a wide Google News query reaches publishers writing in scripts we do not
 *  render well and cannot translate — on 2026-12-10 one Chinese outlet alone
 *  supplied twelve of thirty-six La Liga headlines. Counted rather than
 *  guessed at: a title is dropped when fewer than half its letters are Latin,
 *  which keeps "Mbappé", "Gündoğan" and "Hojbjerg" and drops a sentence that
 *  is not written in this alphabet at all. */
export function unreadableHere(title: string): boolean {
  const letters = title.replace(/[^\p{L}]/gu, '');
  if (letters.length < 4) return false;
  const latin = letters.replace(/[^\p{Script=Latin}]/gu, '');
  return latin.length / letters.length < 0.5;
}

/* ------------------------------------------------------------------ images */

/** A feed's picture is usually a thumbnail, and a thumbnail in a 16:9 card is
 *  a blurred smear. Publishers keep the full-size file at a predictable URL,
 *  so we ask for that instead.
 *
 *  Every rule here was checked against the live CDN on 2026-12-10 rather than
 *  assumed: Football365's 150x150 crop is 8.7 kB, the file it is cut from is
 *  139 kB; the BBC's 240px variant is 8.0 kB against 74 kB at 976. Both the
 *  small and the large URL return 200, so a rule that fires wrongly costs
 *  nothing but a slightly different crop. */
export function upgradeImage(url: string | undefined): string | undefined {
  if (!url || !/^https?:/i.test(url)) return undefined;
  let out = url;

  // WordPress writes every crop as <name>-<w>x<h>.<ext> beside the original.
  // Guarded to plausible image sizes so a date or a score in a filename is
  // left alone.
  out = out.replace(/-(\d{2,4})x(\d{2,4})(\.(?:jpe?g|png|webp|avif))(\?.*)?$/i, '$3$4');

  // BBC iChef serves a width directly in the path.
  out = out.replace(/(ichef\.bbci\.co\.uk\/[^?]*?\/)(\d{2,4})(\/)/i, (_m, head, width, tail) =>
    Number(width) < 800 ? `${head}976${tail}` : `${head}${width}${tail}`,
  );

  // Sky and several others pass the crop as a query string.
  out = out.replace(/([?&])(?:w|width)=\d{1,3}(&|$)/i, '$1width=976$2');

  return out;
}

/** Sprites, tracking pixels and logos dressed up as article pictures. */
const NOT_A_PHOTO = /\/(logo|sprite|icon|avatar|placeholder|default|blank|pixel)[-_.]/i;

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
      image: image && !NOT_A_PHOTO.test(image) ? upgradeImage(image) : undefined,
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
    if (TRADE_PRESS.test(item.source) || TRADE_PRESS.test(item.title)) continue;
    if (unreadableHere(item.title)) continue;
    if (OFF_SECTION.test(item.url) || OTHER_SPORT.test(item.url) || OFF_FORMAT.test(item.url)) continue;
    const existing = seen.get(key);
    // Keep whichever copy carries an image, then whichever is newer.
    if (!existing || (!existing.image && item.image) || item.publishedAt > existing.publishedAt) {
      seen.set(key, existing?.image && !item.image ? { ...item, image: existing.image } : item);
    }
  }
  return [...seen.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Stop one publisher owning the page.
 *
 *  Sorting purely by recency hands the whole feed to whichever source files
 *  fastest — RMC alone supplied 30 of 36 Ligue 1 headlines before this. The
 *  order stays by recency; an item is only held back when its source already
 *  holds a third of the page or filled the row directly above it, and
 *  everything held back is appended rather than thrown away, so the feed is
 *  never shorter for it.
 *
 *  Exported for tests: it is the difference between a feed and a scrape. */
export function balance(items: NewsItem[], limit: number): NewsItem[] {
  const cap = Math.max(3, Math.ceil(limit / 3));
  const pool = [...items];
  const used = new Map<string, number>();
  const out: NewsItem[] = [];

  while (pool.length > 0 && out.length < limit) {
    const previous = out[out.length - 1]?.source;
    // Freshest first, then the two rules, then whatever is left. Scanning from
    // the front each time is what keeps the order close to recency instead of
    // turning the feed into a strict rotation.
    let index = pool.findIndex(
      (item) => item.source !== previous && (used.get(item.source) ?? 0) < cap,
    );
    if (index === -1) index = pool.findIndex((item) => item.source !== previous);
    if (index === -1) index = 0;

    const [picked] = pool.splice(index, 1);
    used.set(picked.source, (used.get(picked.source) ?? 0) + 1);
    out.push(picked);
  }
  return out;
}

/** Merge a feed that carries pictures with one that does not.
 *
 *  Google News reaches publishers nobody else indexes, and carries no image
 *  for any of them. Dropping it would narrow the feed; letting it compete on
 *  recency alone would fill the page with grey boxes, because it is also the
 *  fastest feed we have. So it tops the list up instead of taking part in it:
 *  everything with a picture is laid out first, and the remaining places go to
 *  the best of the rest. */
function topUp(primary: NewsItem[], filler: NewsItem[], limit: number): NewsItem[] {
  const lead = dedupe(primary);
  if (lead.length >= limit) return balance(lead, limit);
  const seen = new Set(lead.map((item) => normalizeTitle(item.title)));
  const rest = dedupe(filler).filter((item) => !seen.has(normalizeTitle(item.title)));
  return [...balance(lead, lead.length), ...rest].slice(0, limit);
}

/** Headlines for one league, from ESPN plus every feed we have for it. */
export async function leagueNews(leagueId: LeagueId, limit = 24): Promise<NewsItem[]> {
  const config = requireLeague(leagueId);
  const feeds = LEAGUE_FEEDS[leagueId] ?? [];
  const [espn, google, ...rest] = await Promise.all([
    soft(() => espnNews(leagueId, 16), [], `espn news ${leagueId}`),
    soft(() => readFeed(googleNewsUrl(config.newsQuery), 'Google News', leagueId), [], `google news ${leagueId}`),
    ...feeds.map((feed) => soft(() => readFeed(feed.url, feed.source, leagueId), [], `rss ${feed.source}`)),
  ]);
  return topUp([...espn, ...rest.flat()], google, limit);
}

/** The cross-league feed used on the dashboard and the news page. */
export async function allNews(limit = 40): Promise<NewsItem[]> {
  const [google, ...rest] = await Promise.all([
    soft(() => readFeed(googleNewsUrl('football soccer transfer news'), 'Google News'), [], 'google news global'),
    ...LEAGUES.map((config) => soft(() => espnNews(config.id, 8), [], `espn news ${config.id}`)),
    ...GLOBAL_FEEDS.map((feed) => soft(() => readFeed(feed.url, feed.source), [], `rss ${feed.source}`)),
  ]);
  return topUp(rest.flat(), google, limit);
}

/** Does a headline actually name one of these clubs?
 *
 *  Loose on purpose. A feed writes "Spurs", "Tottenham" and "Tottenham
 *  Hotspur" for the same club, so the longest word in the club's name is the
 *  one worth matching on, and "FC", "AFC" and the like are dropped because
 *  they match everything. */
export function mentionsForTest(title: string, clubs: string[]): boolean {
  return mentions(title, clubs);
}

function mentions(title: string, clubs: string[]): boolean {
  const text = title.toLowerCase();
  return clubs.some((club) => {
    const words = club
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length > 3 && !['club', 'city', 'united', 'real'].includes(word));
    const key = words.sort((a, b) => b.length - a.length)[0];
    return key ? text.includes(key) : text.includes(club.toLowerCase());
  });
}

/** Headlines about either club, for the match page.
 *
 *  This used to be a bare Google News query, which meant every story on a
 *  match page arrived without a picture and the panel was a column of grey
 *  rectangles. The league's own feeds are read first and filtered down to the
 *  two clubs; Google only fills what is left. */
export async function matchNews(
  leagueId: LeagueId | undefined,
  home: string,
  away: string,
  limit = 6,
): Promise<NewsItem[]> {
  const clubs = [home, away];
  const feeds = leagueId ? LEAGUE_FEEDS[leagueId] ?? [] : [];
  const [google, ...rest] = await Promise.all([
    soft(
      () => readFeed(googleNewsUrl(`"${home}" OR "${away}" football`), 'Google News', leagueId),
      [],
      'match news',
    ),
    ...(leagueId ? [soft(() => espnNews(leagueId, 24), [], `espn news ${leagueId}`)] : []),
    ...feeds.map((feed) => soft(() => readFeed(feed.url, feed.source, leagueId), [], `rss ${feed.source}`)),
  ]);

  const named = rest.flat().filter((item) => mentions(item.title, clubs));
  return topUp(named, google, limit);
}

export const NEWS_SOURCES = [
  'ESPN',
  'Google News (aggregating every indexed publisher)',
  ...GLOBAL_FEEDS.map((f) => f.source),
  ...Object.values(LEAGUE_FEEDS).flat().map((f) => f.source),
].filter((value, index, all) => all.indexOf(value) === index);
