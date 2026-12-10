import type { Prediction } from '@/lib/types';
import { pct } from './ui';

/** The five likeliest scorelines, read straight off the joint distribution. */
export function Scorelines({ prediction }: { prediction: Prediction }) {
  const max = Math.max(...prediction.topScorelines.map((s) => s.probability), 0.0001);

  return (
    <div className="flex flex-col gap-2 px-4 py-4 sm:px-5">
      {prediction.topScorelines.map((line, index) => (
        <div key={`${line.home}-${line.away}`} className="flex items-center gap-3">
          <span
            className={`stat w-[52px] shrink-0 text-[17px] ${
              index === 0 ? 'text-neon' : 'text-silver'
            }`}
          >
            {line.home}–{line.away}
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
            <span
              className="block h-full animate-bar-in origin-left rounded-full"
              style={{
                width: `${(line.probability / max) * 100}%`,
                // Flat neon, not the logo gradient. The gradient belongs to
                // the wordmark; on a bar it reads as decoration, and there
                // were five of them stacked on this page.
                background: index === 0 ? 'rgba(28,223,51,0.62)' : 'rgba(255,255,255,0.18)',
                animationDelay: `${index * 60}ms`,
              }}
            />
          </div>
          <span className="w-[42px] shrink-0 text-right text-[12px] tabular text-muted">
            {pct(line.probability, 1)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Over/under 2.5 and both teams to score. */
export function GoalMarkets({ prediction }: { prediction: Prediction }) {
  const markets = [
    { label: 'Over 2.5 goals', value: prediction.over25, counter: 'Under 2.5', counterValue: 1 - prediction.over25 },
    { label: 'Both teams score', value: prediction.btts, counter: 'No', counterValue: 1 - prediction.btts },
  ];

  return (
    <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 sm:px-5">
      {markets.map((market) => (
        <div key={market.label} className="inset p-3.5">
          {/* Label above the figure, not beside it: side by side, "Over 2.5
              goals" wrapped to three lines against the number in a column
              this narrow. */}
          <p className="eyebrow !text-[10px] leading-tight">{market.label}</p>
          {/* White, not green. Over/under is a distribution read-out, not a
              call, and green here claimed otherwise. */}
          <p className="stat mt-1.5 text-[26px] text-chalk">{pct(market.value)}</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
            <span
              className="block h-full animate-bar-in origin-left rounded-full"
              style={{ width: `${market.value * 100}%`, background: 'rgba(255,255,255,0.32)' }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-faint">
            {market.counter} {pct(market.counterValue)}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Expected goals, stated plainly. */
export function ExpectedGoals({ prediction, homeName, awayName }: { prediction: Prediction; homeName: string; awayName: string }) {
  const rows = [
    { name: homeName, value: prediction.expectedGoals.home },
    { name: awayName, value: prediction.expectedGoals.away },
  ];
  const max = Math.max(...rows.map((r) => r.value), 1);

  return (
    <div className="flex flex-col gap-2.5 px-4 py-4 sm:px-5">
      {rows.map((row, index) => (
        <div key={row.name} className="flex items-center gap-3">
          <span className="w-[108px] shrink-0 truncate text-[12.5px] text-silver">{row.name}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
            <span
              className="block h-full animate-bar-in origin-left rounded-full"
              style={{
                width: `${(row.value / max) * 100}%`,
                // Expected goals is a measurement of both sides, so neither
                // bar is the answer. The leader is simply brighter.
                background:
                  row.value === max ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.2)',
              }}
            />
          </div>
          <span className="w-[34px] shrink-0 text-right text-[12.5px] font-semibold tabular text-chalk">
            {row.value.toFixed(2)}
          </span>
        </div>
      ))}
    </div>
  );
}
