import type { Match, Prediction } from '@/lib/types';
import { waterfall, type Step } from '@/lib/explain';
import { Crest } from '../ui';
import { alpha, type Tones } from './tone';

const pc = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;

/** How the home side's chance was built, one input at a time.
 *
 *  Every bar starts where the last one ended. A bar in the home colour raised
 *  the home side's chance; one in the away colour took it away. The scale is
 *  zoomed to the range the steps actually cover, with gridlines labelled, so
 *  a two-point nudge is visible rather than a hairline on a 0–100 axis. */
export function Waterfall({ match, prediction, tones }: { match: Match; prediction: Prediction; tones: Tones }) {
  const steps = waterfall(prediction);
  const values = steps.flatMap((s) => [s.from, s.to]);
  const lo = Math.max(0, Math.floor((Math.min(...values) - 0.03) * 20) / 20);
  const hi = Math.min(1, Math.ceil((Math.max(...values) + 0.03) * 20) / 20);
  const span = hi - lo || 1;
  const x = (v: number) => ((v - lo) / span) * 100;
  const ticks: number[] = [];
  const stepSize = span > 0.4 ? 0.1 : 0.05;
  for (let t = Math.ceil(lo / stepSize) * stepSize; t <= hi + 1e-9; t += stepSize) ticks.push(Number(t.toFixed(2)));

  const final = prediction.probabilities.home;
  const home = match.home.shortName;
  const away = match.away.shortName;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <p className="flex items-center gap-2.5 text-[13.5px] font-semibold text-chalk">
          <Crest src={match.home.crest} alt={home} size={22} />
          {home}&rsquo;s win chance, step by step
        </p>
        <div className="flex items-center gap-4 text-[11.5px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: tones.home }} />
            Helps {home}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: tones.away }} />
            Helps {away} or the draw
          </span>
        </div>
      </div>

      {/* Axis */}
      <div className="hidden px-5 pt-4 sm:grid sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)_76px] sm:gap-5 sm:px-6">
        <span />
        <div className="relative h-4">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute -translate-x-1/2 text-[10.5px] tabular text-faint"
              style={{ left: `${x(t)}%` }}
            >
              {Math.round(t * 100)}%
            </span>
          ))}
        </div>
        <span />
      </div>

      <ol className="px-5 pb-3 pt-2 sm:px-6">
        {steps.map((step, index) => (
          <Row key={step.key} step={step} index={index} x={x} ticks={ticks} tones={tones} home={home} away={away} />
        ))}
      </ol>

      <div className="grid gap-4 border-t border-line bg-black/20 px-5 py-4 text-[12px] leading-relaxed text-muted sm:grid-cols-[auto_1fr] sm:items-center sm:px-6">
        <p className="flex items-baseline gap-2">
          <span className="text-faint">Result</span>
          <span className="stat text-[24px] text-chalk">{pc(final)}</span>
        </p>
        <p>
          Each bar is measured, not assigned: the whole model is rerun with that one input removed, and
          the difference is the bar. Draw and {away} share what {home} loses, so this one line tells the
          whole story of the three-way split above.
        </p>
      </div>
    </div>
  );
}

function Row({
  step,
  index,
  x,
  ticks,
  tones,
  home,
  away,
}: {
  step: Step;
  index: number;
  x: (v: number) => number;
  ticks: number[];
  tones: Tones;
  home: string;
  away: string;
}) {
  const delta = step.to - step.from;
  const up = delta >= 0;
  const left = x(Math.min(step.from, step.to));
  const width = Math.max(0.6, Math.abs(x(step.to) - x(step.from)));
  const color = step.kind === 'remainder' ? 'rgba(255,255,255,0.35)' : up ? tones.home : tones.away;
  const isEnd = step.kind === 'end';
  const isStart = step.kind === 'start';

  return (
    <li
      className={`grid grid-cols-1 gap-2 border-b border-white/[0.05] py-3.5 last:border-0 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)_76px] sm:items-center sm:gap-5 ${
        isEnd ? 'mt-1 border-t border-t-white/10' : ''
      }`}
    >
      <div className="min-w-0">
        <p className={`text-[13.5px] font-semibold ${isEnd ? 'text-chalk' : 'text-silver'}`}>
          {isEnd ? `${home} win chance` : step.label}
        </p>
        {step.what && <p className="mt-0.5 text-[11.5px] leading-snug text-faint">{step.what}</p>}
        {step.detail && <p className="mt-1 text-[12px] leading-snug text-muted">{step.detail}</p>}
      </div>

      <div className="relative h-[30px]">
        {ticks.map((t) => (
          <span key={t} aria-hidden className="absolute inset-y-0 w-px bg-white/[0.05]" style={{ left: `${x(t)}%` }} />
        ))}
        {/* Where the previous step ended: a dotted connector to this one. */}
        {!isStart && !isEnd && (
          <span
            aria-hidden
            className="absolute -top-4 bottom-1/2 w-px border-l border-dashed border-white/20"
            style={{ left: `${x(step.from)}%` }}
          />
        )}
        {isStart ? (
          <span
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/60 bg-ink"
            style={{ left: `${x(step.to)}%` }}
          />
        ) : isEnd ? (
          <span
            className="absolute inset-y-[3px] left-0 origin-left animate-bar-in rounded-[8px]"
            style={{
              width: `${x(step.to)}%`,
              background: `linear-gradient(90deg, ${alpha(tones.home, 0.15)}, ${alpha(tones.home, 0.9)})`,
              boxShadow: `0 0 24px -6px ${alpha(tones.home, 0.8)}`,
            }}
          />
        ) : (
          <span
            className="absolute inset-y-[6px] origin-left animate-bar-in rounded-[6px]"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              background: `linear-gradient(${up ? 90 : 270}deg, ${alpha(color, 0.55)}, ${color})`,
              animationDelay: `${index * 80}ms`,
              transformOrigin: up ? 'left' : 'right',
            }}
          />
        )}
      </div>

      <div className="flex items-baseline justify-between gap-3 sm:block sm:text-right">
        {isStart || isEnd ? (
          <p className={`stat ${isEnd ? 'text-[20px] text-chalk' : 'text-[14px] text-muted'}`}>{pc(step.to)}</p>
        ) : (
          <>
            <p className="stat text-[15px]" style={{ color }}>
              {up ? '+' : '−'}
              {Math.abs(delta * 100).toFixed(1)}
            </p>
            <p className="text-[10.5px] tabular text-faint sm:mt-1">
              → {pc(step.to)}
              <span className="sr-only"> {up ? `towards ${home}` : `away from ${home}, towards ${away} or the draw`}</span>
            </p>
          </>
        )}
      </div>
    </li>
  );
}
