import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Card, Crest, Empty } from '@/components/ui';
import { KickoffTime, matchHref } from '@/components/MatchCard';
import { Hint } from '@/components/analysis/parts';
import { LEAGUES, isLeagueId, league as leagueConfig } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { predictMany, upcomingMatches } from '@/lib/model/engine';
import { BLEND } from '@/lib/model/blend';
import { valueLabel, valueReadings, type ValueReading } from '@/lib/value';
import type { LeagueId, Match, Prediction } from '@/lib/types';

export const maxDuration = 60;

export const metadata: Metadata = {
  title: 'Value Finder: Where the Model Disagrees With the Odds',
  description:
    'Every upcoming fixture where our goals model and the bookmakers disagree most: model probability, market probability, the price on offer and the fair price, for 1X2 and over/under 2.5 goals.',
  alternates: { canonical: '/value' },
  openGraph: { url: '/value' },
};

interface SearchParams {
  league?: string;
  market?: string;
  min?: string;
}

const MINS = [0, 5, 10, 20];
const pc = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;

export default function ValuePage({ searchParams }: { searchParams: SearchParams }) {
  const league = searchParams.league && isLeagueId(searchParams.league) ? searchParams.league : null;
  const market = searchParams.market === 'goals' || searchParams.market === 'result' ? searchParams.market : 'all';
  const min = MINS.includes(Number(searchParams.min)) ? Number(searchParams.min) : 10;

  return (
    <div className="flex flex-col gap-6">
      <header className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0c110e] px-5 py-8 sm:px-8 sm:py-10">
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-neon/[0.12] blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-32 left-10 h-72 w-72 rounded-full bg-sky-400/[0.07] blur-3xl" />
        <p className="section-kicker relative">
          <b>Value finder</b>
          <span aria-hidden className="h-px w-6 bg-white/20" />
          Next 7 days
        </p>
        <h1 className="display relative mt-2.5 text-[34px] text-chalk sm:text-[52px]">
          Where the model <span className="neon-text">disagrees</span>
          <br className="hidden sm:block" /> with the odds
        </h1>
        <p className="relative mt-4 max-w-[68ch] text-[14px] leading-relaxed text-silver">
          For every priced fixture, the goals model&rsquo;s own chance of each outcome next to the bookmakers&rsquo;
          chance with their margin taken out. <b className="text-chalk">Value</b> is what the model alone would expect
          one unit at the quoted price to return. Sorted biggest first.
        </p>
        <div className="relative mt-5 flex max-w-[68ch] gap-3 rounded-[16px] border border-amber-300/20 bg-amber-300/[0.05] px-4 py-3">
          <span aria-hidden className="mt-0.5 text-[15px]">⚖︎</span>
          <p className="text-[12.5px] leading-relaxed text-silver">
            Read these as disagreements, not tips. Replayed over finished seasons, the market&rsquo;s numbers have been
            slightly sharper than the model&rsquo;s on its own, which is why every prediction on this site leans{' '}
            {Math.round(BLEND.marketWeight * 100)}% towards the market. A big gap often means the market knows
            something the model cannot see, like an injury or a rotated side.
          </p>
        </div>
      </header>

      <Filters league={league} market={market} min={min} />

      <Suspense
        key={`${league}-${market}-${min}`}
        fallback={
          <div className="grid gap-3 lg:grid-cols-2">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton h-[190px] rounded-[22px]" />
            ))}
          </div>
        }
      >
        <Readings league={league} market={market} min={min} />
      </Suspense>
    </div>
  );
}

function Filters({ league, market, min }: { league: LeagueId | null; market: string; min: number }) {
  const href = (next: Partial<{ league: LeagueId | null; market: string; min: number }>) => {
    const search = new URLSearchParams();
    const l = next.league === undefined ? league : next.league;
    const m = next.market ?? market;
    const v = next.min ?? min;
    if (l) search.set('league', l);
    if (m !== 'all') search.set('market', m);
    if (v !== 10) search.set('min', String(v));
    const q = search.toString();
    return q ? `/value?${q}` : '/value';
  };
  const pill = (active: boolean) => ({ className: 'focus-ring pill', 'data-active': active });
  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-wrap">
        <Link href={href({ league: null })} {...pill(!league)}>All competitions</Link>
        {LEAGUES.map((l) => (
          <Link key={l.id} href={href({ league: l.id })} {...pill(league === l.id)}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: l.accent }} />
            {l.shortName}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: 'All markets' },
          { id: 'result', label: 'Match result' },
          { id: 'goals', label: 'Over/under 2.5' },
        ].map((m) => (
          <Link key={m.id} href={href({ market: m.id })} {...pill(market === m.id)}>
            {m.label}
          </Link>
        ))}
        <span className="mx-1 h-5 w-px bg-white/10" />
        <span className="text-[12px] text-faint">Value at least</span>
        {MINS.map((v) => (
          <Link key={v} href={href({ min: v })} {...pill(min === v)}>
            {v === 0 ? 'Any' : `+${v}%`}
          </Link>
        ))}
      </div>
    </div>
  );
}

async function Readings({ league, market, min }: { league: LeagueId | null; market: string; min: number }) {
  const fixtures = await soft(
    () => upcomingMatches(7, league ? [league] : undefined),
    [] as Match[],
    'value fixtures',
  );
  const pre = fixtures.filter((m) => m.state === 'pre');
  const predictions = pre.length
    ? await soft(() => predictMany(pre), new Map<string, Prediction>(), 'value predictions')
    : new Map<string, Prediction>();

  const all: ValueReading[] = pre.flatMap((m) => {
    const p = predictions.get(m.id);
    return p ? valueReadings(m, p) : [];
  });
  const priced = new Set(all.map((r) => r.match.id)).size;
  const shown = all
    .filter((r) => (market === 'result' ? ['home', 'draw', 'away'].includes(r.market) : market === 'goals' ? r.market.startsWith('over') || r.market.startsWith('under') : true))
    .filter((r) => r.value * 100 >= min)
    .sort((a, b) => b.value - a.value);

  const best = shown[0];
  const stats = [
    { label: 'Fixtures priced', value: String(priced), sub: `of ${pre.length} in the next 7 days` },
    { label: 'Readings shown', value: String(shown.length), sub: min ? `at +${min}% or more` : 'every outcome' },
    { label: 'Biggest gap', value: best ? `+${pc(best.value)}` : '—', sub: best ? `${valueLabel(best.market, best.match)}` : 'nothing to show' },
  ];

  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-[18px] border border-white/[0.07] bg-white/[0.025] px-4 py-3.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-faint">{s.label}</p>
            <p className="stat mt-1.5 text-[24px] text-chalk sm:text-[30px]">{s.value}</p>
            <p className="mt-0.5 truncate text-[11.5px] text-muted">{s.sub}</p>
          </div>
        ))}
      </div>

      {shown.length ? (
        <>
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.slice(0, 30).map((r, i) => (
            <ValueCard key={`${r.match.id}-${r.market}`} r={r} rank={i + 1} />
          ))}
        </div>
        {shown.length > 30 && (
          <p className="text-center text-[12.5px] text-muted">
            Showing the 30 biggest of {shown.length}. Raise the minimum or pick a competition to narrow it down.
          </p>
        )}
        </>
      ) : (
        <Card>
          <Empty
            title={priced ? 'Nothing clears that bar right now' : 'No prices yet'}
            detail={
              priced
                ? 'Lower the minimum value, or widen the markets. Model and market agree more often than not.'
                : 'Prices usually appear a few days before kick-off.'
            }
          />
        </Card>
      )}
    </>
  );
}

function ValueCard({ r, rank }: { r: ValueReading; rank: number }) {
  const config = leagueConfig(r.match.leagueId);
  const strong = rank <= 3 && r.value >= 0.15;
  const wide = Math.abs(r.gap) >= 0.12;
  return (
    <Link
      href={matchHref(r.match)}
      className={`focus-ring group card relative flex flex-col overflow-hidden transition-colors hover:border-white/20 ${strong ? 'rim-neon' : ''}`}
    >
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <span className="text-[11px] font-semibold tabular text-faint">#{rank}</span>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <Crest src={r.match.home.crest} alt={r.match.home.shortName} size={20} />
          <span className="truncate text-[13px] font-semibold text-chalk">
            {r.match.home.shortName} <span className="text-faint">v</span> {r.match.away.shortName}
          </span>
          <Crest src={r.match.away.crest} alt={r.match.away.shortName} size={20} />
        </span>
        <span className="hidden shrink-0 items-center gap-1.5 text-[11px] text-faint sm:flex">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: config?.accent }} />
          {config?.shortName} · <KickoffTime iso={r.match.kickoff} withDate />
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto] items-end gap-4 px-5 pt-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Selection</p>
          <p className="mt-1 truncate text-[19px] font-semibold text-chalk">{valueLabel(r.market, r.match)}</p>
        </div>
        <div className="text-right">
          <p className="flex items-center justify-end gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
            Value
            <Hint>
              Model chance × quoted price − 1. If the model alone were right, one unit at this price would return this
              much on average. The market disagrees, and has the better record.
            </Hint>
          </p>
          <p className={`stat mt-1 text-[30px] leading-none ${strong ? 'neon-text' : 'text-chalk'}`}>
            {r.value >= 0 ? '+' : ''}
            {pc(r.value, 1)}
          </p>
        </div>
      </div>

      {wide && (
        <p className="mx-5 mt-3 rounded-[10px] bg-amber-300/[0.07] px-3 py-1.5 text-[11.5px] text-amber-200/90">
          A gap this wide usually means the market knows something: check the team news first.
        </p>
      )}
      <div className="px-5 pb-1 pt-4">
        <div className="relative h-[30px] rounded-[10px] bg-white/[0.04]">
          <span
            className="absolute inset-y-0 left-0 rounded-[10px] bg-white/[0.10]"
            style={{ width: `${r.implied * 100}%` }}
          />
          <span
            className="absolute inset-y-[5px] left-0 origin-left animate-bar-in rounded-[7px]"
            style={{ width: `${r.model * 100}%`, background: 'linear-gradient(90deg, rgba(28,223,51,0.25), rgba(28,223,51,0.75))' }}
          />
          <span aria-hidden className="absolute -inset-y-1 w-[2px] rounded-full bg-chalk" style={{ left: `${r.implied * 100}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-faint">
          <span>
            <span className="inline-block h-2 w-2 rounded-full bg-neon/70" /> Model {pc(r.model)}
          </span>
          <span>
            Market {pc(r.implied)} <span className="inline-block h-2 w-[2px] bg-chalk" />
          </span>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-4 gap-px border-t border-line bg-white/[0.04] text-center">
        {[
          { k: 'Price', v: r.price.toFixed(2) },
          { k: 'Fair price', v: Number.isFinite(r.fair) ? r.fair.toFixed(2) : '—' },
          { k: 'Gap', v: `${r.gap >= 0 ? '+' : ''}${(r.gap * 100).toFixed(1)} pts` },
          { k: 'Published', v: pc(r.published) },
        ].map((d) => (
          <div key={d.k} className="bg-[#0d120f] px-2 py-2.5">
            <dt className="text-[10px] font-semibold uppercase tracking-[0.06em] text-faint">{d.k}</dt>
            <dd className="mt-0.5 text-[13.5px] font-semibold tabular text-chalk">{d.v}</dd>
          </div>
        ))}
      </dl>
    </Link>
  );
}
