import type { Match, Prediction } from '@/lib/types';
import { Crest, Empty } from '../ui';
import { Hint } from './parts';
import { alpha, type Tones } from './tone';

const pc = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
type Outcome = 'home' | 'draw' | 'away';

/** Three readings of each outcome, one under the other.
 *
 *  The engine pools its own read with the bookmakers' in log-odds space, and
 *  leans on the market because the market has tested sharper. Showing only
 *  the pooled number hides the interesting part, which is where the model on
 *  its own disagrees. So: the model alone, the market alone, and the figure
 *  that comes out when the two are combined. */
export function MarketCompare({
  match,
  prediction,
  tones,
  marketWeight,
}: {
  match: Match;
  prediction: Prediction;
  tones: Tones;
  marketWeight: number;
}) {
  const implied = prediction.market?.implied;
  const edge = prediction.edge;
  if (!implied || !edge) {
    return (
      <div className="card">
        <Empty
          title="No bookmaker price yet"
          detail="Prices usually appear a few days before kick-off. Until then every figure on this page is the model alone."
        />
      </div>
    );
  }

  const rows: { key: Outcome; label: string; crest?: string; tone: string }[] = [
    { key: 'home', label: match.home.shortName, crest: match.home.crest, tone: tones.home },
    { key: 'draw', label: 'Draw', tone: '#e8ece9' },
    { key: 'away', label: match.away.shortName, crest: match.away.crest, tone: tones.away },
  ];
  const model = {
    home: implied.home + edge.home,
    draw: implied.draw + edge.draw,
    away: implied.away + edge.away,
  };
  const peak = Math.max(...rows.flatMap((r) => [model[r.key], implied[r.key], prediction.probabilities[r.key]]));
  const scale = (v: number) => `${Math.max(1.5, (v / (peak * 1.08)) * 100)}%`;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-chalk">
          Who thinks what
          <Hint>
            The bookmakers&rsquo; prices are turned into probabilities with their profit margin removed.
            The final figure combines both, weighting the market at {Math.round(marketWeight * 100)}%.
          </Hint>
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
          <Legend swatch="striped" label="Model alone" />
          <Legend swatch="dim" label="Bookmakers" />
          <Legend swatch="solid" label="Final blend" />
        </div>
      </div>

      <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
        {rows.map((row) => {
          const diff = edge[row.key];
          const big = Math.abs(diff) >= 0.03;
          return (
            <div key={row.key} className="grid gap-3 sm:grid-cols-[150px_minmax(0,1fr)_110px] sm:items-center sm:gap-5">
              <div className="flex items-center gap-2.5">
                {row.crest ? (
                  <Crest src={row.crest} alt={row.label} size={24} />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.07] text-[11px] font-bold text-silver">=</span>
                )}
                <span className="truncate text-[13.5px] font-semibold text-chalk">{row.label}</span>
              </div>

              <div className="flex flex-col gap-1.5">
                <Bar width={scale(model[row.key])} value={model[row.key]} tone={row.tone} kind="striped" />
                <Bar width={scale(implied[row.key])} value={implied[row.key]} tone={row.tone} kind="dim" />
                <Bar width={scale(prediction.probabilities[row.key])} value={prediction.probabilities[row.key]} tone={row.tone} kind="solid" />
              </div>

              <div className="sm:text-right">
                <p
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-bold tabular ${
                    !big ? 'bg-white/[0.05] text-muted' : diff > 0 ? 'bg-neon/[0.12] text-neon' : 'bg-loss/[0.12] text-loss'
                  }`}
                >
                  {diff > 0 ? '+' : '−'}
                  {Math.abs(diff * 100).toFixed(1)} pts
                </p>
                <p className="mt-1 text-[11px] text-faint">{!big ? 'In agreement' : diff > 0 ? 'Model rates higher' : 'Model rates lower'}</p>
              </div>
            </div>
          );
        })}
      </div>

      <p className="border-t border-line bg-black/20 px-5 py-3.5 text-[12px] leading-relaxed text-muted sm:px-6">
        A gap is a difference of opinion, not a tip. Over years of tested matches the bookmakers&rsquo;
        opening prices have been at least as sharp as the model, so the final figure leans their way and
        keeps the model&rsquo;s reasoning for the {Math.round((1 - marketWeight) * 100)}% that is its own.
      </p>
    </div>
  );
}

function Bar({ width, value, tone, kind }: { width: string; value: number; tone: string; kind: 'striped' | 'dim' | 'solid' }) {
  const background =
    kind === 'solid'
      ? `linear-gradient(90deg, ${alpha(tone, 0.55)}, ${tone})`
      : kind === 'dim'
        ? alpha(tone, 0.22)
        : `repeating-linear-gradient(135deg, ${alpha(tone, 0.55)} 0 5px, ${alpha(tone, 0.18)} 5px 10px)`;
  return (
    <div className="flex items-center gap-2.5">
      <span className="h-[12px] flex-1">
        <span
          className="block h-full origin-left animate-bar-in rounded-full"
          style={{ width, background, boxShadow: kind === 'solid' ? `0 0 14px -4px ${tone}` : 'none' }}
        />
      </span>
      <span className={`w-[48px] shrink-0 text-right text-[12px] tabular ${kind === 'solid' ? 'font-bold text-chalk' : 'text-muted'}`}>
        {pc(value)}
      </span>
    </div>
  );
}

function Legend({ swatch, label }: { swatch: 'striped' | 'dim' | 'solid'; label: string }) {
  const background =
    swatch === 'solid'
      ? 'rgba(255,255,255,0.85)'
      : swatch === 'dim'
        ? 'rgba(255,255,255,0.22)'
        : 'repeating-linear-gradient(135deg, rgba(255,255,255,0.6) 0 3px, rgba(255,255,255,0.15) 3px 6px)';
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-2.5 w-4 rounded-full" style={{ background }} />
      {label}
    </span>
  );
}
