import Link from 'next/link';
import type { Match, Prediction } from '@/lib/types';
import { league } from '@/lib/config/leagues';
import { matchPath } from '@/lib/seo';
import { Crest, LiveDot, pct, shownProbabilities } from './ui';
import { ScanButton } from './ScanButton';
import { ConfidenceGauge } from './analysis/parts';
import { tierOf } from '@/lib/explain';

/** Readable, crawlable: the id first, then the fixture in words. */
export function matchHref(match: Match) {
  return matchPath(match);
}

/** Kickoff in the reader's locale, rendered on the client only to avoid a
 *  server/client timezone mismatch. */
export function KickoffTime({ iso, withDate = false }: { iso: string; withDate?: boolean }) {
  const date = new Date(iso);
  return (
    <time dateTime={iso} suppressHydrationWarning className="tabular">
      {withDate
        ? date.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
        : date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
    </time>
  );
}

/** How a fixture opens, everywhere in the app.
 *
 *  Pressing one runs the scanner and lands on the breakdown, rather than
 *  jumping straight to the answer. A finished match is the exception: there
 *  is nothing left to predict, so it is a plain link. */
function OpenMatch({
  match,
  className,
  children,
}: {
  match: Match;
  className: string;
  children: React.ReactNode;
}) {
  if (match.state === 'post') {
    return (
      <Link href={matchHref(match)} className={className}>
        {children}
      </Link>
    );
  }
  const config = league(match.leagueId);
  return (
    <ScanButton
      target={{
        href: matchHref(match),
        leagueName: config?.shortName,
        kickoff: match.kickoff,
        home: { name: match.home.shortName, crest: match.home.crest },
        away: { name: match.away.shortName, crest: match.away.crest },
      }}
      label={`Scan ${match.home.shortName} against ${match.away.shortName}`}
      className={className}
    >
      {children}
    </ScanButton>
  );
}

function StatusBadge({ match }: { match: Match }) {
  if (match.state === 'live') {
    return (
      <span className="live-badge">
        <LiveDot />
        {match.clock ?? 'Live'}
      </span>
    );
  }
  if (match.state === 'post') {
    return <span className="chip !px-2 !py-0.5 !text-[10.5px] uppercase tracking-wide">Full time</span>;
  }
  if (match.state === 'postponed') {
    return <span className="chip !px-2 !py-0.5 !text-[10.5px] uppercase tracking-wide">Postponed</span>;
  }
  return (
    <span className="text-[11.5px] font-medium text-muted">
      <KickoffTime iso={match.kickoff} />
    </span>
  );
}

/** One club in a fixture row.
 *
 *  Any win probability is printed on the club's own line rather than in a
 *  separate bar underneath, so no number has to be matched back to a name. */
function Side({
  team,
  score,
  dim,
  chance,
  favoured,
}: {
  team: Match['home'];
  score?: number;
  dim?: boolean;
  chance?: number;
  favoured?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Crest src={team.crest} alt={team.shortName} size={26} />
      <span
        className={`min-w-0 flex-1 truncate text-[13.5px] font-medium ${
          dim ? 'text-muted' : 'text-chalk'
        }`}
      >
        {team.shortName}
      </span>
      {chance !== undefined && (
        <span
          className={`shrink-0 text-[12.5px] font-semibold tabular ${
            favoured ? 'text-neon' : 'text-faint'
          }`}
        >
          {pct(chance)}
        </span>
      )}
      {score !== undefined && (
        <span
          className={`stat shrink-0 text-[19px] ${dim ? 'text-muted' : 'text-chalk'}`}
        >
          {score}
        </span>
      )}
    </div>
  );
}

/** The standard fixture row used on Matches, the dashboard and league pages. */
export function MatchRow({ match, prediction }: { match: Match; prediction?: Prediction }) {
  const config = league(match.leagueId);
  const finished = match.state === 'post';
  const homeLost = finished && match.score ? match.score.home < match.score.away : false;
  const awayLost = finished && match.score ? match.score.away < match.score.home : false;
  const chances = prediction ? shownProbabilities(prediction) : null;
  const showChances = Boolean(chances) && !finished;
  const call = chances ? callOf(chances) : null;

  return (
    <OpenMatch
      match={match}
      className="focus-ring group block rounded-[var(--r-md)] border border-transparent px-3.5 py-3 transition-colors hover:border-line hover:bg-white/[0.03]"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[11px] font-medium text-faint">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: config?.accent ?? '#8A948E' }} />
          {config?.shortName}
        </span>
        <StatusBadge match={match} />
      </div>

      <div className="mt-2.5 grid gap-1.5">
        <Side
          team={match.home}
          score={match.score?.home}
          dim={homeLost}
          chance={showChances ? chances!.home : undefined}
          favoured={call === 'home'}
        />
        <Side
          team={match.away}
          score={match.score?.away}
          dim={awayLost}
          chance={showChances ? chances!.away : undefined}
          favoured={call === 'away'}
        />
      </div>

      {showChances && (
        <p className="mt-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="truncate text-faint">
            Draw <span className={call === 'draw' ? 'font-semibold text-neon' : 'text-muted'}>
              {pct(chances!.draw)}
            </span>
          </span>
          <span className="shrink-0 text-faint">
            Score{' '}
            <span className="tabular font-medium text-muted">
              {prediction!.predictedScore.home}&ndash;{prediction!.predictedScore.away}
            </span>
          </span>
        </p>
      )}
    </OpenMatch>
  );
}

/** The wider card used for the live strip and top predictions. */
export function MatchTile({ match, prediction }: { match: Match; prediction?: Prediction }) {
  const config = league(match.leagueId);
  const chances = prediction ? shownProbabilities(prediction) : null;
  const call = chances ? callOf(chances) : null;
  return (
    <OpenMatch
      match={match}
      className="focus-ring tap group flex min-w-[246px] flex-1 flex-col rounded-[18px] border border-line bg-gradient-to-b from-white/[0.045] to-white/[0.015] p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-medium text-faint">{config?.shortName}</span>
        <StatusBadge match={match} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <Crest src={match.home.crest} alt={match.home.shortName} size={34} />
          <span className="w-full truncate text-[11.5px] font-medium text-silver">{match.home.shortName}</span>
          {prediction && (
            <span
              className={`stat text-[17px] ${call === 'home' ? 'text-neon' : 'text-faint'}`}
            >
              {pct(chances!.home)}
            </span>
          )}
        </div>

        <div className="shrink-0 text-center">
          {match.score ? (
            <span className="stat text-[24px] text-chalk">
              {match.score.home}<span className="px-1 font-normal text-faint">–</span>{match.score.away}
            </span>
          ) : (
            // The kickoff time already sits in the badge above; repeating it
            // here just crowds the tile.
            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">v</span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <Crest src={match.away.crest} alt={match.away.shortName} size={34} />
          <span className="w-full truncate text-[11.5px] font-medium text-silver">{match.away.shortName}</span>
          {prediction && (
            <span
              className={`stat text-[17px] ${call === 'away' ? 'text-neon' : 'text-faint'}`}
            >
              {pct(chances!.away)}
            </span>
          )}
        </div>
      </div>

      {prediction && (
        <p className="mt-3 border-t border-line pt-2.5 text-center text-[11px] text-faint">
          Draw{' '}
          <span className={call === 'draw' ? 'font-semibold text-neon' : 'text-muted'}>
            {pct(chances!.draw)}
          </span>
        </p>
      )}
    </OpenMatch>
  );
}

/** Which outcome the model actually calls, and by how much. */
function callOf(probabilities: { home: number; draw: number; away: number }) {
  const { home, draw, away } = probabilities;
  if (home >= draw && home >= away) return 'home' as const;
  if (away >= draw && away >= home) return 'away' as const;
  return 'draw' as const;
}

/** One outcome, drawn as a bar.
 *
 *  A bar whose length is the probability needs no decoding: the longest one is
 *  the call, and how much longer it is than the next one is the confidence.
 *  Three numbers in a row cannot do that, however large you set them. */
function OutcomeBar({
  label,
  crest,
  value,
  leading,
}: {
  label: string;
  crest?: string;
  value: number;
  leading: boolean;
}) {
  return (
    <div className="relative flex items-center gap-2 overflow-hidden rounded-[8px] px-2 py-[7px]">
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 rounded-[8px]"
        style={{
          width: `${Math.max(4, value * 100)}%`,
          // Fading the fill keeps the eye on where the bar ends rather than on
          // the block of colour, which is the part that carries the number.
          background: leading
            ? 'linear-gradient(90deg, rgba(28,223,51,0.26), rgba(28,223,51,0.07))'
            : 'linear-gradient(90deg, rgba(255,255,255,0.075), rgba(255,255,255,0.02))',
          boxShadow: leading ? 'inset 2px 0 0 rgba(28,223,51,0.75)' : 'none',
        }}
      />
      {crest !== undefined ? (
        <Crest src={crest} alt={label} size={18} />
      ) : (
        <span aria-hidden className="h-[18px] w-[18px]" />
      )}
      <span
        className={`relative min-w-0 flex-1 truncate text-[12.5px] ${
          leading ? 'font-semibold text-chalk' : 'font-medium text-muted'
        }`}
      >
        {label}
      </span>
      <span
        className={`stat relative shrink-0 text-[13px] ${leading ? 'text-neon' : 'text-faint'}`}
      >
        {pct(value)}
      </span>
    </div>
  );
}

/** Prediction-first card for the Predictions page and the dashboard.
 *
 *  Earlier versions boxed the favoured club in a green frame with a glow
 *  behind it. One of those is a nice touch; six in a column is a wall, and the
 *  green stopped meaning anything. Now the three outcomes are three bars, the
 *  longest one is the call, and the only green on the card is that bar. */
export function PredictionCard({ match, prediction }: { match: Match; prediction: Prediction }) {
  const config = league(match.leagueId);
  const probabilities = shownProbabilities(prediction);
  const call = callOf(probabilities);

  const pick =
    call === 'draw' ? 'Draw' : call === 'home' ? match.home.shortName : match.away.shortName;
  const tier = tierOf(probabilities);

  return (
    <OpenMatch
      match={match}
      className="focus-ring tap group flex flex-col rounded-[18px] border border-line bg-gradient-to-b from-white/[0.045] to-white/[0.015] p-4"
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="flex min-w-0 items-center gap-1.5 font-medium text-faint">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: config?.accent ?? '#8D9792' }}
          />
          <span className="truncate">{config?.shortName}</span>
        </span>
        <span className="shrink-0 font-medium text-muted">
          <KickoffTime iso={match.kickoff} withDate />
        </span>
      </div>

      <div className="mt-2.5 flex flex-col gap-1">
        <OutcomeBar
          label={match.home.shortName}
          crest={match.home.crest}
          value={probabilities.home}
          leading={call === 'home'}
        />
        <OutcomeBar label="Draw" value={probabilities.draw} leading={call === 'draw'} />
        <OutcomeBar
          label={match.away.shortName}
          crest={match.away.crest}
          value={probabilities.away}
          leading={call === 'away'}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-[11.5px]">
        <span className="flex min-w-0 items-center gap-2.5">
          <ConfidenceGauge level={tier.level} size="sm" />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-chalk">{pick === 'Draw' ? 'Draw' : `${pick} to win`}</span>
            <span className="block truncate text-[10.5px] text-faint">{tier.label}</span>
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="stat block rounded-[7px] bg-white/[0.06] px-2 py-1 text-[13px] text-chalk">
            {prediction.predictedScore.home}&ndash;{prediction.predictedScore.away}
          </span>
        </span>
      </div>
    </OpenMatch>
  );
}
