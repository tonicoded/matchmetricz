import Link from 'next/link';
import type { Match, Prediction } from '@/lib/types';
import { league } from '@/lib/config/leagues';
import { Crest, LiveDot, pct, shownProbabilities } from './ui';

export function matchHref(match: Match) {
  return `/match/${match.leagueId}/${match.id}`;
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

function StatusBadge({ match }: { match: Match }) {
  if (match.state === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-neon/12 px-2 py-0.5">
        <LiveDot />
        <span className="text-[10.5px] font-bold uppercase tracking-wide text-neon">
          {match.clock ?? 'Live'}
        </span>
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
          className={`shrink-0 font-display text-[20px] font-bold tabular leading-none ${
            dim ? 'text-muted' : 'text-chalk'
          }`}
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
    <Link
      href={matchHref(match)}
      className="focus-ring group block rounded-[13px] border border-transparent px-3.5 py-3 transition-colors hover:border-line hover:bg-white/[0.025]"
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
    </Link>
  );
}

/** The wider card used for the live strip and top predictions. */
export function MatchTile({ match, prediction }: { match: Match; prediction?: Prediction }) {
  const config = league(match.leagueId);
  const chances = prediction ? shownProbabilities(prediction) : null;
  const call = chances ? callOf(chances) : null;
  return (
    <Link
      href={matchHref(match)}
      className="focus-ring group flex min-w-[246px] flex-1 flex-col rounded-[14px] border border-line bg-white/[0.018] p-3.5 transition-colors hover:border-line-strong hover:bg-white/[0.035]"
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
            <span className="font-display text-[26px] font-extrabold italic leading-none tabular text-chalk">
              {match.score.home}<span className="px-1 text-muted">–</span>{match.score.away}
            </span>
          ) : (
            // The kickoff time already sits in the badge above; repeating it
            // here just crowds the tile.
            <span className="font-display text-[18px] font-bold italic leading-none text-faint">v</span>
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
    </Link>
  );
}

/** Which outcome the model actually calls, and by how much. */
function callOf(probabilities: { home: number; draw: number; away: number }) {
  const { home, draw, away } = probabilities;
  if (home >= draw && home >= away) return 'home' as const;
  if (away >= draw && away >= home) return 'away' as const;
  return 'draw' as const;
}

/** One side of a head-to-head card. The predicted winner is the only thing
 *  on it that carries colour, so the call is readable at a glance instead of
 *  having to be worked out from three numbers in a row. */
function SideCell({
  team,
  value,
  leading,
}: {
  team: Match['home'];
  value: number;
  leading: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-2 rounded-[13px] border px-2 py-3.5 text-center transition-colors ${
        leading ? 'border-neon/35 bg-neon/[0.07]' : 'border-transparent'
      }`}
    >
      <Crest src={team.crest} alt={team.shortName} size={40} />
      <p
        className={`w-full truncate text-[12.5px] font-medium leading-tight ${
          leading ? 'text-chalk' : 'text-muted'
        }`}
      >
        {team.shortName}
      </p>
      <p className={`stat text-[25px] ${leading ? 'text-neon' : 'text-silver'}`}>{pct(value)}</p>
    </div>
  );
}

/** Prediction-first card for the Predictions page and the dashboard.
 *
 *  The two clubs sit side by side, the way the fixture is actually spoken
 *  about, and the model's call is the only coloured thing on the card. The
 *  previous version stacked the clubs over a three-segment bar, which meant
 *  reading "84% / 10% / 5%" and mapping each number back onto a row above
 *  it — the winner was in there, but you had to decode it. */
export function PredictionCard({ match, prediction }: { match: Match; prediction: Prediction }) {
  const config = league(match.leagueId);
  const probabilities = shownProbabilities(prediction);
  const call = callOf(probabilities);

  const pick =
    call === 'draw'
      ? 'Draw'
      : call === 'home'
        ? match.home.shortName
        : match.away.shortName;

  return (
    <Link
      href={matchHref(match)}
      className="focus-ring group flex flex-col rounded-[15px] border border-line bg-white/[0.018] p-3.5 transition-colors hover:border-line-strong hover:bg-white/[0.035]"
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="flex min-w-0 items-center gap-1.5 font-medium text-faint">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: config?.accent ?? '#8A948E' }}
          />
          <span className="truncate">{config?.shortName}</span>
        </span>
        <span className="shrink-0 font-medium text-muted">
          <KickoffTime iso={match.kickoff} withDate />
        </span>
      </div>

      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1">
        <SideCell team={match.home} value={probabilities.home} leading={call === 'home'} />

        <div className="flex shrink-0 flex-col items-center gap-1 px-1.5">
          <span className="eyebrow !text-[9px] !tracking-[0.08em]">Draw</span>
          <span
            className={`text-[14px] font-semibold tabular ${
              call === 'draw' ? 'text-neon' : 'text-muted'
            }`}
          >
            {pct(probabilities.draw)}
          </span>
        </div>

        <SideCell team={match.away} value={probabilities.away} leading={call === 'away'} />
      </div>

      <div className="mt-3 flex items-end justify-between gap-3 border-t border-line pt-3">
        <div className="min-w-0">
          <p className="eyebrow !text-[9.5px]">Model calls</p>
          <p className="mt-1 truncate text-[13.5px] font-semibold text-chalk">{pick}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="eyebrow !text-[9.5px]">Score</p>
          <p className="mt-1 tabular text-[13.5px] font-semibold text-chalk">
            {prediction.predictedScore.home}&ndash;{prediction.predictedScore.away}
          </p>
        </div>
      </div>
    </Link>
  );
}
