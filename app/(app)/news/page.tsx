import { Suspense } from 'react';
import Link from 'next/link';
import { Card, PageHeader, SkeletonRows } from '@/components/ui';
import { NewsLead, NewsRow } from '@/components/NewsList';
import { LEAGUES, isLeagueId, league as leagueConfig } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { allNews, leagueNews, NEWS_SOURCES } from '@/lib/providers/news';
import type { LeagueId, NewsItem } from '@/lib/types';

export const revalidate = 900;
export const maxDuration = 60;

export const metadata = {
  title: 'Football news',
  description: 'Headlines aggregated from ESPN, Google News and publisher feeds across Europe.',
};

export default function NewsPage({ searchParams }: { searchParams: { league?: string } }) {
  const selected = searchParams.league && isLeagueId(searchParams.league) ? searchParams.league : null;

  return (
    <div>
      <PageHeader
        title="Football news"
        subtitle={`Pulled together from ${NEWS_SOURCES.length} free sources, de-duplicated and sorted by recency. Headlines link straight to the publisher.`}
      />

      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible">
        <Link
          href="/news"
          className={`focus-ring shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
            !selected ? 'border-neon/45 bg-neon/10 text-neon' : 'border-line text-muted hover:text-chalk'
          }`}
        >
          All football
        </Link>
        {LEAGUES.map((config) => (
          <Link
            key={config.id}
            href={`/news?league=${config.id}`}
            className={`focus-ring flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
              selected === config.id ? 'border-neon/45 bg-neon/10 text-neon' : 'border-line text-muted hover:text-chalk'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: config.accent }} />
            {config.shortName}
          </Link>
        ))}
      </div>

      <Suspense
        key={selected ?? 'all'}
        fallback={
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="skeleton h-[280px] rounded-[13px] lg:col-span-2" />
            <Card><SkeletonRows rows={5} height="h-16" /></Card>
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
          <p className="text-[13.5px] font-medium text-silver">No headlines right now</p>
          <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted">
            Every feed is either quiet or temporarily unreachable. This page refreshes on its own
            every fifteen minutes.
          </p>
        </div>
      </Card>
    );
  }

  const [lead, second, ...rest] = items;
  const sources = [...new Set(items.map((item) => item.source))];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <NewsLead item={lead} />
        </div>
        <Card className="flex flex-col">
          <p className="px-4 pt-4 text-[11px] uppercase tracking-wide text-faint">Also now</p>
          <div className="flex flex-col gap-1 p-3">
            {[second, ...rest.slice(0, 3)].filter(Boolean).map((item) => (
              <NewsRow key={item.id} item={item} />
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex items-baseline justify-between gap-3 px-4 pt-4 sm:px-5">
          <h2 className="eyebrow !text-silver">
            {league ? `More ${leagueConfig(league)?.shortName}` : 'More headlines'}
          </h2>
          <span className="text-[11px] text-faint">{sources.length} sources</span>
        </div>
        <div className="grid gap-1 p-3 md:grid-cols-2 xl:grid-cols-3">
          {rest.slice(3).map((item) => (
            <NewsRow key={item.id} item={item} />
          ))}
        </div>
      </Card>

      <p className="text-[11.5px] leading-relaxed text-faint">
        Sources in this feed: {sources.join(', ')}. MatchMetricz links to publishers and does not
        reproduce their articles.
      </p>
    </div>
  );
}
