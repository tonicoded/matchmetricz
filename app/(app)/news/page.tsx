import { Suspense } from 'react';
import Link from 'next/link';
import { Card, PageHeader, SkeletonRows } from '@/components/ui';
import { NewsCard, NewsLead, NewsRow } from '@/components/NewsList';
import { LEAGUES, isLeagueId, league as leagueConfig } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { allNews, leagueNews, NEWS_SOURCES } from '@/lib/providers/news';
import type { LeagueId, NewsItem } from '@/lib/types';

export const revalidate = 900;
export const maxDuration = 60;

export const metadata = {
  title: "Football News: Latest Headlines from Europe's Top Leagues",
  description:
    'The latest football news from BBC Sport, Sky Sports, ESPN, MARCA and more, for the Premier League, LaLiga, Serie A, Bundesliga, Ligue 1, Eredivisie and the Champions League.',
  alternates: { canonical: '/news' },
  openGraph: { url: '/news' },
};

export default function NewsPage({ searchParams }: { searchParams: { league?: string } }) {
  const selected = searchParams.league && isLeagueId(searchParams.league) ? searchParams.league : null;

  return (
    <div>
      <PageHeader
        title="Football news"
        subtitle={`${NEWS_SOURCES.length} feeds in one place, duplicates removed, newest first. Every headline takes you to the publisher.`}
      />

      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible">
        <Link
          href="/news"
          className="focus-ring pill"
          data-active={!selected}
        >
          All football
        </Link>
        {LEAGUES.map((config) => (
          <Link
            key={config.id}
            href={`/news?league=${config.id}`}
            className="focus-ring pill"
            data-active={selected === config.id}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: config.accent }} />
            {config.shortName}
          </Link>
        ))}
      </div>

      <Suspense
        key={selected ?? 'all'}
        fallback={
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="skeleton aspect-[16/10] rounded-[var(--r-lg)]" />
            <SkeletonRows rows={6} height="h-[76px]" />
          </div>
        }
      >
        <Feed league={selected} />
      </Suspense>
    </div>
  );
}

async function Feed({ league }: { league: LeagueId | null }) {
  const items = league
    ? await soft(() => leagueNews(league, 36), [] as NewsItem[], `news ${league}`)
    : await soft(() => allNews(40), [] as NewsItem[], 'news all');

  if (!items.length) {
    return (
      <Card>
        <div className="px-6 py-12 text-center">
          <p className="text-[13.5px] font-medium text-silver">Nothing new right now</p>
          <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted">
            Every feed is quiet or temporarily down. This page checks again every fifteen minutes.
          </p>
        </div>
      </Card>
    );
  }

  // A feed reads top to bottom: one story at full size, three beside it, then
  // a grid. Sizing is how a page says what matters, and a wall of identical
  // rows says nothing.
  const [lead, ...rest] = items;
  const beside = rest.slice(0, 6);
  const grid = rest.slice(6);
  const sources = [...new Set(items.map((item) => item.source))];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <NewsLead item={lead} tall />
        <div className="flex flex-col gap-1.5">
          {beside.map((item) => (
            <NewsRow key={item.id} item={item} />
          ))}
        </div>
      </div>

      {grid.length > 0 && (
        <div>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="eyebrow !text-silver">
              {league ? `More ${leagueConfig(league)?.shortName}` : 'More stories'}
            </h2>
            <span className="text-[11px] text-faint">
              {sources.length} {sources.length === 1 ? 'publisher' : 'publishers'}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {grid.map((item) => (
              <NewsCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      )}

      <p className="text-[11.5px] leading-relaxed text-faint">
        In this feed: {sources.join(', ')}. Headlines and pictures stay with the publisher. We link,
        we do not reprint.
      </p>
    </div>
  );
}
