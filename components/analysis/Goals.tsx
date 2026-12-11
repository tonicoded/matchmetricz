import type { Match, Prediction } from '@/lib/types';
import type { GoalBreakdown } from '@/lib/explain';
import { Crest } from '../ui';
import { Hint } from './parts';
import { alpha, drawFill, inkOn, type Tones } from './tone';

const pc = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;

/** Every scoreline from 0–0 to 5–5, as a map.
 *
 *  Rows are the home side's goals, columns the visitors'. Cells below the
 *  diagonal are home wins and take the home colour, cells above it the away
 *  colour, the diagonal is the draw. Brightness is probability. So the shape
 *  of the whole match is visible at a glance: where the light pools is where
 *  the model thinks this ends. */
export function ScoreMap({
  match,
  prediction,
  breakdown,
  tones,
}: {
  match: Match;
  prediction: Prediction;
  breakdown: GoalBreakdown;
  tones: Tones;
}) {
  const { grid, max, regions } = breakdown;
  const top = prediction.topScorelines[0];
  const size = grid.length;

  return (
    <div className="card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-chalk">
          Every scoreline, mapped
          <Hint>
            Each square is one exact result. The brighter it is, the likelier. Squares on the
            diagonal are draws; below it {match.home.shortName} win, above it {match.away.shortName} win.
            The outlined square is the single likeliest score.
          </Hint>
        </p>
        <span className="text-[11.5px] text-faint">Before kick-off</span>
      </div>

      <div className="flex flex-1 flex-col items-center px-3 py-5 sm:px-6">
        <div className="grid w-full max-w-[520px] grid-cols-[28px_minmax(0,1fr)] gap-2 sm:grid-cols-[40px_minmax(0,1fr)]">
          {/* Away header */}
          <span />
          <div>
            <p className="mb-2 flex items-center justify-center gap-1.5 text-[11.5px] font-semibold" style={{ color: tones.away }}>
              <Crest src={match.away.crest} alt={match.away.shortName} size={16} />
              {match.away.shortName} goals →
            </p>
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
              {Array.from({ length: size }, (_, a) => (
                <span key={a} className="text-center text-[11px] font-semibold tabular text-faint">
                  {a}
                </span>
              ))}
            </div>
          </div>

          {/* Home axis */}
          <div className="flex flex-col">
            <span className="h-0" />
            <div className="grid h-full gap-1" style={{ gridTemplateRows: `repeat(${size}, minmax(0, 1fr))` }}>
              {Array.from({ length: size }, (_, h) => (
                <span key={h} className="flex items-center justify-end pr-1 text-[11px] font-semibold tabular text-faint">
                  {h}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
            {grid.flatMap((row, h) =>
              row.map((value, a) => {
                const strength = max > 0 ? value / max : 0;
                const isDraw = h === a;
                const tone = h > a ? tones.home : h < a ? tones.away : '#ffffff';
                const isTop = top && top.home === h && top.away === a;
                const fill = 0.05 + strength * 0.8;
                const ink = strength > 0.5 && !isDraw ? inkOn(tone) : '#f8f9f8';
                return (
                  <div
                    key={`${h}-${a}`}
                    className="relative flex aspect-square animate-pop-in items-center justify-center rounded-[7px] sm:rounded-[9px]"
                    style={{
                      background: isDraw ? drawFill(fill * 0.6) : alpha(tone, fill),
                      boxShadow: isTop
                        ? '0 0 0 2px var(--neon), 0 0 22px -2px rgba(28,223,51,0.6)'
                        : 'inset 0 0 0 1px rgba(255,255,255,0.04)',
                      animationDelay: `${(h + a) * 30}ms`,
                    }}
                    title={`${match.home.shortName} ${h}–${a} ${match.away.shortName}: ${pc(value, 1)}`}
                  >
                    <span
                      className="text-[9.5px] font-bold tabular sm:text-[12px]"
                      style={{
                        color: strength > 0.15 ? ink : 'var(--faint)',
                        textShadow: ink === '#f8f9f8' || ink === '#ffffff' ? '0 1px 6px rgba(0,0,0,0.5)' : 'none',
                      }}
                    >
                      {value >= 0.0095 ? (value * 100).toFixed(value >= 0.1 ? 0 : 1) : value >= 0.001 ? '<1' : ''}
                    </span>
                  </div>
                );
              }),
            )}
          </div>
        </div>

        <p className="mt-2 flex items-center gap-1.5 self-start pl-0 text-[11.5px] font-semibold sm:pl-2" style={{ color: tones.home }}>
          <Crest src={match.home.crest} alt={match.home.shortName} size={16} />
          ↓ {match.home.shortName} goals
        </p>

        <div className="mt-5 grid w-full grid-cols-3 gap-2">
          <Region label={`${match.home.shortName} win`} value={regions.home} color={tones.home} />
          <Region label="Draw" value={regions.draw} color={drawFill(0.6)} />
          <Region label={`${match.away.shortName} win`} value={regions.away} color={tones.away} />
        </div>
        {prediction.market && (
          <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
            These region totals are the goals model alone. The headline figures also blend in the
            bookmakers, which is why they can differ by a few points.
          </p>
        )}
      </div>
    </div>
  );
}

function Region({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="min-w-0 rounded-[12px] border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[11px] text-muted">
        <span className="h-2 w-2 shrink-0 rounded-[3px]" style={{ background: color }} />
        <span className="truncate">{label}</span>
      </p>
      <p className="stat mt-1 text-[18px] text-chalk">{pc(value)}</p>
    </div>
  );
}

/** How many goals in total, as columns, split at 2.5. */
export function GoalCount({
  prediction,
  breakdown,
  match,
  tones,
}: {
  prediction: Prediction;
  breakdown: GoalBreakdown;
  match: Match;
  tones: Tones;
}) {
  const totals = breakdown.totals;
  const peak = Math.max(...totals.map((t) => t.probability), 0.0001);
  const over = prediction.over25;
  const lines = prediction.topScorelines;

  return (
    <div className="flex flex-col gap-5">
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-chalk">
            How many goals?
            <Hint>
              The chance of each total number of goals in the match. Everything left of the line is
              &ldquo;under 2.5&rdquo; (0, 1 or 2 goals); everything right of it is &ldquo;over&rdquo;.
            </Hint>
          </p>
          <span className="text-[11.5px] tabular text-muted">
            {(prediction.expectedGoals.home + prediction.expectedGoals.away).toFixed(2)} expected
          </span>
        </div>

        <div className="px-5 pb-5 pt-6 sm:px-6">
          <div className="relative flex h-[170px] items-end gap-2 sm:gap-3">
            {totals.map((t, index) => {
              const isOver = t.goals >= 3;
              return (
                <div key={t.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[11px] font-semibold tabular text-silver">{pc(t.probability)}</span>
                  <span
                    className="w-full origin-bottom animate-grow-up rounded-t-[8px]"
                    style={{
                      height: `${(t.probability / peak) * 100}%`,
                      minHeight: 3,
                      animationDelay: `${index * 60}ms`,
                      background: isOver
                        ? 'linear-gradient(180deg, rgba(28,223,51,0.9), rgba(28,223,51,0.25))'
                        : 'linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0.1))',
                    }}
                  />
                </div>
              );
            })}
            {/* The 2.5 line sits between the "2" and "3" columns. */}
            <span
              aria-hidden
              className="pointer-events-none absolute -top-3 bottom-0 w-px border-l border-dashed border-white/40"
              style={{ left: `${(3 / totals.length) * 100}%` }}
            />
          </div>
          <div className="mt-2 flex gap-2 sm:gap-3">
            {totals.map((t) => (
              <span key={t.label} className="flex-1 text-center text-[12px] font-semibold tabular text-muted">
                {t.label}
              </span>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <Split label="Under 2.5" value={1 - over} lead={over < 0.5} color="rgba(255,255,255,0.7)" />
            <Split label="Over 2.5" value={over} lead={over >= 0.5} color="var(--neon)" />
          </div>
          <div className="mt-2.5">
            <Meter
              label="Both teams score"
              value={prediction.btts}
              left={`No ${pc(1 - prediction.btts)}`}
              right={`Yes ${pc(prediction.btts)}`}
            />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <p className="text-[13.5px] font-semibold text-chalk">Top five exact scores</p>
        </div>
        <ol className="flex flex-col gap-2 px-5 py-4 sm:px-6">
          {lines.map((line, index) => {
            const tone = line.home > line.away ? tones.home : line.home < line.away ? tones.away : null;
            return (
              <li key={`${line.home}-${line.away}`} className="flex items-center gap-3">
                <span className="w-4 text-[11px] font-semibold tabular text-faint">{index + 1}</span>
                <span
                  className={`stat w-[54px] shrink-0 rounded-[8px] py-1.5 text-center text-[15px] ${
                    index === 0 ? 'bg-neon text-[#04120a]' : 'bg-white/[0.05] text-chalk'
                  }`}
                >
                  {line.home}–{line.away}
                </span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                  <span
                    className="block h-full origin-left animate-bar-in rounded-full"
                    style={{
                      width: `${(line.probability / (lines[0]?.probability || 1)) * 100}%`,
                      background: tone ? alpha(tone, 0.85) : drawFill(0.55),
                      animationDelay: `${index * 60}ms`,
                    }}
                  />
                </span>
                <span className="w-[46px] text-right text-[12.5px] font-semibold tabular text-silver">
                  {pc(line.probability, 1)}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="border-t border-line px-5 py-3 text-[11.5px] leading-relaxed text-faint sm:px-6">
          {match.home.shortName} first. Colour shows who wins each score.
        </p>
      </div>
    </div>
  );
}

function Split({ label, value, lead, color }: { label: string; value: number; lead: boolean; color: string }) {
  return (
    <div
      className={`rounded-[14px] border px-4 py-3 ${lead ? 'border-white/15 bg-white/[0.05]' : 'border-white/[0.06] bg-white/[0.015]'}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{label}</p>
      <p className="stat mt-1.5 text-[24px]" style={{ color: lead ? color : 'var(--muted)' }}>
        {pc(value)}
      </p>
    </div>
  );
}

function Meter({ label, value, left, right }: { label: string; value: number; left: string; right: string }) {
  return (
    <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.015] px-4 py-3">
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
        <span>{label}</span>
      </div>
      <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
        <span className="h-full bg-white/25" style={{ width: `${(1 - value) * 100}%` }} />
        <span className="h-full bg-neon/80" style={{ width: `${value * 100}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[12px] tabular">
        <span className="text-muted">{left}</span>
        <span className="font-semibold text-chalk">{right}</span>
      </div>
    </div>
  );
}
