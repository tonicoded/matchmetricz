import type { Match } from '@/lib/types';
import { headToHead, mergeMeetings, tallyMeetings, type H2HMeeting } from '@/lib/model/features';
import { teamKey } from '@/lib/providers/names';
import { Crest, Empty } from '../ui';
import { alpha, drawFill, type Tones } from './tone';

/** Every meeting in this list is between these two clubs, so both sides are
 *  named from the fixture itself. Resolving each source's own spelling instead
 *  put "Leeds United" on one row and "Leeds" on the eight below it. */
interface Sides {
  homeId: string;
  awayId: string;
  homeName: string;
  awayName: string;
}

/** One of our own historical rows, oriented to this fixture: whoever was at
 *  home that day is not who is at home today. */
function fromHistory(meetings: ReturnType<typeof headToHead>['meetings'], sides: Sides): H2HMeeting[] {
  return meetings.map((m) => {
    const hosted = m.homeTeam === sides.homeId;
    const ours = hosted ? m.homeGoals : m.awayGoals;
    const theirs = hosted ? m.awayGoals : m.homeGoals;
    return {
      date: m.date,
      homeName: hosted ? sides.homeName : sides.awayName,
      awayName: hosted ? sides.awayName : sides.homeName,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      result: ours > theirs ? 'home' : ours < theirs ? 'away' : 'draw',
    } satisfies H2HMeeting;
  });
}

/** The same for a row that arrived as two names rather than two ids. A name
 *  `teamKey` cannot place keeps its spelling and leaves `result` unset: the
 *  meeting is listed but not counted, rather than counted the wrong way. */
function fromNames(
  meetings: { date: string; homeName: string; awayName: string; homeGoals: number; awayGoals: number }[],
  sides: Sides,
): H2HMeeting[] {
  return meetings.map((m) => {
    const home = teamKey(m.homeName);
    const away = teamKey(m.awayName);
    const hosted = home === sides.homeId && away === sides.awayId;
    const visited = home === sides.awayId && away === sides.homeId;
    if (!hosted && !visited) return { ...m };
    const ours = hosted ? m.homeGoals : m.awayGoals;
    const theirs = hosted ? m.awayGoals : m.homeGoals;
    return {
      ...m,
      homeName: hosted ? sides.homeName : sides.awayName,
      awayName: hosted ? sides.awayName : sides.homeName,
      result: ours > theirs ? 'home' : ours < theirs ? 'away' : 'draw',
    } satisfies H2HMeeting;
  });
}

export function HeadToHead({
  match,
  own,
  espn,
  tones,
}: {
  match: Match;
  own: ReturnType<typeof headToHead>;
  espn: { date: string; homeName: string; awayName: string; homeGoals: number; awayGoals: number }[];
  tones: Tones;
}) {
  // Both sources: the CSVs go back a decade but only cover domestic football;
  // the API has this season including the European rounds.
  const sides = { homeId: match.home.id, awayId: match.away.id, homeName: match.home.shortName, awayName: match.away.shortName };
  const meetings = mergeMeetings(fromHistory(own.meetings, sides), fromNames(espn, sides));
  const tally = tallyMeetings(meetings);

  if (!meetings.length) {
    return (
      <div className="card">
        <Empty title="No recorded meetings" detail="These two have not met in the history we hold." />
      </div>
    );
  }

  const oldest = meetings[meetings.length - 1]?.date;
  const since = oldest ? new Date(oldest).getUTCFullYear() : undefined;
  const counted = Math.max(1, tally.counted);
  const parts = [
    { key: 'home', value: tally.homeWins, label: `${match.home.shortName} wins`, color: tones.home },
    { key: 'draw', value: tally.draws, label: 'Draws', color: drawFill(0.4) },
    { key: 'away', value: tally.awayWins, label: `${match.away.shortName} wins`, color: tones.away },
  ];

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-start">
      <div className="card flex flex-col overflow-hidden p-5 sm:p-6">
        <div>
          <div className="flex items-center justify-between gap-3">
            <Crest src={match.home.crest} alt={match.home.shortName} size={40} />
            <p className="text-center text-[12px] text-muted">
              <span className="stat block text-[34px] text-chalk">{meetings.length}</span>
              meetings{since ? ` since ${since}` : ''}
            </p>
            <Crest src={match.away.crest} alt={match.away.shortName} size={40} />
          </div>

          {tally.counted > 0 && (
            <>
              <div className="mt-6 flex h-[14px] gap-[3px] overflow-hidden rounded-full">
                {parts.map((part) =>
                  part.value > 0 ? (
                    <span
                      key={part.key}
                      className="h-full origin-left animate-bar-in"
                      style={{ width: `${(part.value / counted) * 100}%`, background: part.color }}
                    />
                  ) : null,
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {parts.map((part, index) => (
                  <div
                    key={part.key}
                    className={`rounded-[14px] border border-white/[0.06] bg-white/[0.02] px-3 py-3 ${
                      index === 1 ? 'text-center' : index === 2 ? 'text-right' : ''
                    }`}
                  >
                    <p className="stat text-[28px]" style={{ color: part.key === 'draw' ? 'var(--silver)' : part.color }}>
                      {part.value}
                    </p>
                    <p className="mt-1 truncate text-[11.5px] text-muted">{part.label}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.02] px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Goals per meeting</p>
            <p className="stat mt-1.5 text-[22px] text-chalk">{(tally.goals / Math.max(1, meetings.length)).toFixed(1)}</p>
          </div>
          <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.02] px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Weight in the model</p>
            <p className="mt-1.5 text-[13px] font-semibold leading-snug text-silver">Small, by design</p>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <ul className="max-h-[460px] divide-y divide-white/[0.05] overflow-y-auto">
          {meetings.map((meeting, index) => {
            const color =
              meeting.result === 'home' ? tones.home : meeting.result === 'away' ? tones.away : meeting.result === 'draw' ? 'rgba(255,255,255,0.5)' : 'transparent';
            return (
              <li key={`${meeting.date}-${index}`} className="flex items-center gap-3 px-4 py-3 text-[13px] sm:px-5">
                <span aria-hidden className="h-7 w-[3px] shrink-0 rounded-full" style={{ background: meeting.result === 'draw' ? 'rgba(255,255,255,0.45)' : color }} />
                <time dateTime={meeting.date} suppressHydrationWarning className="w-[58px] shrink-0 tabular text-[11.5px] text-faint">
                  {meeting.date ? new Date(meeting.date).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) : '—'}
                </time>
                <span className="min-w-0 flex-1 truncate text-right text-silver">{meeting.homeName}</span>
                <span
                  className="shrink-0 rounded-[8px] px-2.5 py-1 font-bold tabular text-chalk"
                  style={{ background: meeting.result ? alpha(meeting.result === 'draw' ? '#ffffff' : color, 0.12) : 'rgba(255,255,255,0.05)' }}
                >
                  {meeting.homeGoals}–{meeting.awayGoals}
                </span>
                <span className="min-w-0 flex-1 truncate text-silver">{meeting.awayName}</span>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-line bg-black/20 px-5 py-3 text-[11.5px] leading-relaxed text-faint">
          Coloured by who won, from today&rsquo;s point of view. Ten seasons of league results plus the cup and
          European meetings the match feed carries. Squads turn over, so older meetings count for little.
        </p>
      </div>
    </div>
  );
}
