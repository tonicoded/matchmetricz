import type { Lineups as LineupsData, LineupPlayer, Match } from '@/lib/types';
import { Crest, Empty } from './ui';

/** Outfield grouping, so an XI reads as a shape rather than a list. */
const GROUPS: { label: string; match: (position?: string) => boolean }[] = [
  { label: 'Goalkeeper', match: (p) => p === 'G' || p === 'GK' },
  { label: 'Defence', match: (p) => Boolean(p && /^(D|CD|LB|RB|LWB|RWB|SW)/.test(p)) },
  { label: 'Midfield', match: (p) => Boolean(p && /^(M|CM|DM|AM|LM|RM)/.test(p)) },
  { label: 'Attack', match: (p) => Boolean(p && /^(F|CF|LF|RF|LW|RW|S|ST)/.test(p)) },
];

function group(players: LineupPlayer[]) {
  const seen = new Set<string>();
  const out = GROUPS.map(({ label, match }) => {
    const members = players.filter((p) => !seen.has(p.name) && match(p.position));
    members.forEach((p) => seen.add(p.name));
    return { label, members };
  }).filter((g) => g.members.length > 0);

  // Anything the position codes did not cover still has to appear.
  const rest = players.filter((p) => !seen.has(p.name));
  if (rest.length) out.push({ label: 'Squad', members: rest });
  return out;
}

function Player({ player }: { player: LineupPlayer }) {
  return (
    <li className="flex items-baseline gap-2.5">
      <span className="w-[22px] shrink-0 text-right text-[11px] tabular text-faint">
        {player.jersey ?? '—'}
      </span>
      <span className="min-w-0 flex-1 truncate text-[12.5px] text-silver">{player.name}</span>
      {player.subbedOut && (
        <span className="shrink-0 text-[10px] font-medium text-faint" title="Substituted">
          off
        </span>
      )}
    </li>
  );
}

function Side({
  team,
  lineup,
}: {
  team: Match['home'];
  lineup: LineupsData['home'];
}) {
  if (!lineup) return null;
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2.5">
        <Crest src={team.crest} alt={team.shortName} size={24} />
        <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-chalk">
          {team.shortName}
        </p>
        {lineup.formation && (
          <span className="chip shrink-0 tabular !text-[10.5px]">{lineup.formation}</span>
        )}
      </div>

      <div className="mt-3.5 flex flex-col gap-3">
        {group(lineup.starters).map((section) => (
          <div key={section.label}>
            <p className="eyebrow !text-[9.5px]">{section.label}</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {section.members.map((player) => (
                <Player key={player.name} player={player} />
              ))}
            </ul>
          </div>
        ))}
      </div>

      {lineup.bench.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="eyebrow !text-[9.5px]">Bench</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
            {lineup.bench
              .map((p) => (p.subbedIn ? `${p.name} (on)` : p.name))
              .join(' · ')}
          </p>
        </div>
      )}
    </div>
  );
}

export function LineupsPanel({ match, lineups }: { match: Match; lineups?: LineupsData }) {
  if (!lineups?.confirmed) {
    return (
      <Empty
        title="Team sheets not out yet"
        detail={
          match.state === 'pre'
            ? 'Clubs name their side about an hour before kick-off. This panel fills in as soon as they do.'
            : 'The source did not publish a starting eleven for this fixture.'
        }
      />
    );
  }

  return (
    <div className="px-5 pb-5 pt-4">
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
        <Side team={match.home} lineup={lineups.home} />
        <Side team={match.away} lineup={lineups.away} />
      </div>

      <p className="mt-5 border-t border-line pt-3.5 text-[11.5px] leading-relaxed text-faint">
        Team sheets are shown, not priced in. Judging what a missing player is worth needs a
        history of who started which match, and no free source carries one far enough back to test
        against — so the probability above does not move on this, and we would rather say that than
        invent a number for it.
      </p>
    </div>
  );
}
