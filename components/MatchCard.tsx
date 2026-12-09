import Link from 'next/link';
import type { Match, Prediction } from '@/lib/types';
import { league } from '@/lib/config/leagues';
import { Crest, LiveDot, pct } from './ui';
import { ProbabilityBar } from './Probability';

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

function Side({ team, score, dim }: { team: Match['home']; score?: number; dim?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Crest src={team.crest} alt={team.shortName} size={26} />
      <span className={`min-w-0 flex-1 truncate text-[13.5px] font-medium ${dim ? 'text-muted' : 'text-chalk'}`}>
        {team.shortName}
      </span>
      {score !== undefined && (
        <span className={`shrink-0 font-display text-[20px] font-bold tabular leading-none ${dim ? 'text-muted' : 'text-chalk'}`}>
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
        <Side team={match.home} score={match.score?.home} dim={homeLost} />
        <Side team={match.away} score={match.score?.away} dim={awayLost} />
      </div>

      {prediction && !finished && (
        <div className="mt-3">
          <ProbabilityBar probabilities={prediction.probabilities} size="sm" />
        </div>
      )}
    </Link>
  );
}

/** The wider card used for the live strip and top predictions. */
export function MatchTile({ match, prediction }: { match: Match; prediction?: Prediction }) {
  const config = league(match.leagueId);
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
        </div>
      </div>

      {prediction && (
        <div className="mt-3.5">
          <ProbabilityBar probabilities={prediction.probabilities} size="sm" />
        </div>
      )}
    </Link>
  );
}

/** Prediction-first card for the Predictions page. */
export function PredictionCard({ match, prediction }: { match: Match; prediction: Prediction }) {
  const config = league(match.leagueId);
  const picks = [
    { label: match.home.shortName, value: prediction.probabilities.home },
    { label: 'Draw', value: prediction.probabilities.draw },
    { label: match.away.shortName, value: prediction.probabilities.away },
  ];
  const best = picks.reduce((a, b) => (b.value > a.value ? b : a));

  return (
    <Link
      href={matchHref(match)}
      className="focus-ring group flex flex-col rounded-[14px] border border-line bg-white/[0.018] p-4 transition-colors hover:border-line-strong hover:bg-white/[0.035]"
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="flex items-center gap-1.5 font-medium text-faint">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: config?.accent ?? '#8A948E' }} />
          {config?.shortName}
        </span>
        <span className="font-medium text-muted">
          <KickoffTime iso={match.kickoff} withDate />
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2.5">
        <Crest src={match.home.crest} alt={match.home.shortName} size={24} />
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-chalk">{match.home.shortName}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-2.5">
        <Crest src={match.away.crest} alt={match.away.shortName} size={24} />
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-chalk">{match.away.shortName}</span>
      </div>

      <div className="mt-3.5">
        <ProbabilityBar probabilities={prediction.probabilities} size="sm" />
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-line pt-3">
        <div className="min-w-0">
          <p className="text-[10.5px] uppercase tracking-wide text-faint">Model pick</p>
          <p className="truncate text-[13px] font-semibold text-chalk">
            {best.label} <span className="tabular text-neon">{pct(best.value)}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[10.5px] uppercase tracking-wide text-faint">Score</p>
          <p className="tabular text-[13px] font-semibold text-chalk">
            {prediction.predictedScore.home}–{prediction.predictedScore.away}
          </p>
        </div>
      </div>
    </Link>
  );
}
