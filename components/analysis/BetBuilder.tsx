'use client';

import { useMemo, useState } from 'react';
import {
  comboProbability,
  describe,
  fairOdds,
  naiveProbability,
  satisfies,
  selectionKey,
  type Selection,
} from '@/lib/model/builder';

const pc = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const LINES = [0.5, 1.5, 2.5, 3.5, 4.5];

type Names = { home: string; away: string };

/** Pick any mix of outcomes and see the chance they all land together, read
 *  straight off the score grid so correlated parts are handled exactly. */
export function BetBuilder({
  grid,
  names,
  tones,
}: {
  /** 11x11, aligned to the published home/draw/away. */
  grid: number[][];
  names: Names;
  tones: { home: string; away: string };
}) {
  const [picks, setPicks] = useState<Selection[]>([]);
  const [line, setLine] = useState(2.5);
  const keys = new Set(picks.map((p) => selectionKey(p).key));

  const toggle = (sel: Selection) => {
    const { key, group } = selectionKey(sel);
    setPicks((current) => {
      if (current.some((p) => selectionKey(p).key === key)) return current.filter((p) => selectionKey(p).key !== key);
      return [...current.filter((p) => selectionKey(p).group !== group), sel];
    });
  };

  const probability = useMemo(() => (picks.length ? comboProbability(grid, picks) : 0), [grid, picks]);
  const naive = useMemo(() => (picks.length > 1 ? naiveProbability(grid, picks) : null), [grid, picks]);
  const odds = fairOdds(probability);

  const presets: { label: string; picks: Selection[] }[] = [
    { label: `${names.home} win + over 1.5`, picks: [{ kind: 'result', pick: 'home' }, { kind: 'total', line: 1.5, side: 'over' }] },
    { label: 'Both score + over 2.5', picks: [{ kind: 'btts', yes: true }, { kind: 'total', line: 2.5, side: 'over' }] },
    { label: 'Draw + under 2.5', picks: [{ kind: 'result', pick: 'draw' }, { kind: 'total', line: 2.5, side: 'under' }] },
    { label: `${names.away} or draw + both score`, picks: [{ kind: 'double', pick: 'X2' }, { kind: 'btts', yes: true }] },
  ];

  const Chip = ({ sel, children, tone }: { sel: Selection; children: React.ReactNode; tone?: string }) => {
    const on = keys.has(selectionKey(sel).key);
    return (
      <button
        type="button"
        onClick={() => toggle(sel)}
        aria-pressed={on}
        className={`focus-ring flex min-h-[40px] items-center justify-center gap-1.5 rounded-[12px] border px-3 py-2 text-[12.5px] font-semibold transition-all ${
          on
            ? 'border-neon/70 bg-neon/[0.14] text-chalk shadow-[0_0_22px_-6px_rgba(28,223,51,0.7)]'
            : 'border-white/[0.08] bg-white/[0.025] text-silver hover:border-white/20 hover:text-chalk'
        }`}
      >
        {tone && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: tone }} />}
        {children}
      </button>
    );
  };

  const Group = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
    <div className="border-b border-white/[0.05] px-5 py-4 last:border-0 sm:px-6">
      <p className="mb-2.5 flex items-baseline justify-between gap-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
        {title}
        {hint && <span className="text-[11px] font-normal normal-case tracking-normal text-faint">{hint}</span>}
      </p>
      {children}
    </div>
  );

  const size = 6;
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:items-start">
      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-line px-5 py-4 sm:px-6">
          <span className="mr-1 self-center text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Try</span>
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setPicks(preset.picks)}
              className="focus-ring rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[12px] font-medium text-silver transition-colors hover:border-white/25 hover:text-chalk"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <Group title="Result">
          <div className="grid grid-cols-3 gap-2">
            <Chip sel={{ kind: 'result', pick: 'home' }} tone={tones.home}>{names.home}</Chip>
            <Chip sel={{ kind: 'result', pick: 'draw' }}>Draw</Chip>
            <Chip sel={{ kind: 'result', pick: 'away' }} tone={tones.away}>{names.away}</Chip>
            <Chip sel={{ kind: 'double', pick: '1X' }}>{names.home} or draw</Chip>
            <Chip sel={{ kind: 'double', pick: '12' }}>No draw</Chip>
            <Chip sel={{ kind: 'double', pick: 'X2' }}>{names.away} or draw</Chip>
          </div>
        </Group>

        <Group title="Total goals" hint="Pick a line">
          <div className="mb-2 flex gap-1 rounded-[12px] bg-black/30 p-1">
            {LINES.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLine(l)}
                className={`focus-ring flex-1 rounded-[9px] py-1.5 text-[12px] font-semibold tabular transition-colors ${
                  line === l ? 'bg-white/[0.12] text-chalk' : 'text-muted hover:text-chalk'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Chip sel={{ kind: 'total', line, side: 'over' }}>Over {line}</Chip>
            <Chip sel={{ kind: 'total', line, side: 'under' }}>Under {line}</Chip>
          </div>
        </Group>

        <Group title="Both teams to score">
          <div className="grid grid-cols-2 gap-2">
            <Chip sel={{ kind: 'btts', yes: true }}>Yes, both score</Chip>
            <Chip sel={{ kind: 'btts', yes: false }}>No</Chip>
          </div>
        </Group>

        <Group title="Team goals & clean sheets">
          <div className="grid grid-cols-2 gap-2">
            {(['home', 'away'] as const).map((side) => (
              <div key={side} className="flex flex-col gap-2">
                <Chip sel={{ kind: 'teamTotal', team: side, line: 0.5, side: 'over' }} tone={tones[side]}>
                  {names[side]} score
                </Chip>
                <Chip sel={{ kind: 'teamTotal', team: side, line: 1.5, side: 'over' }} tone={tones[side]}>
                  {names[side]} 2+ goals
                </Chip>
                <Chip sel={{ kind: 'cleanSheet', team: side }} tone={tones[side]}>
                  {names[side]} clean sheet
                </Chip>
                <Chip sel={{ kind: 'margin', team: side, atLeast: 2 }} tone={tones[side]}>
                  {names[side]} win by 2+
                </Chip>
              </div>
            ))}
          </div>
        </Group>

        <Group title="Exact score" hint="Tap a square">
          <ScorePicker grid={grid} size={size} picks={picks} onPick={(h, a) => toggle({ kind: 'score', home: h, away: a })} names={names} />
        </Group>
      </div>

      <aside className="card rim-neon relative overflow-hidden xl:sticky xl:top-[150px]">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-neon/[0.10] blur-3xl" />
        <div className="relative px-5 py-5 sm:px-6">
          <p className="section-kicker">
            <b>Your combination</b>
          </p>
          {picks.length === 0 ? (
            <div className="py-8 text-center">
              <p className="display text-[26px] text-chalk">Pick anything</p>
              <p className="mx-auto mt-2 max-w-[34ch] text-[13px] leading-relaxed text-muted">
                Choose one or more outcomes on the left, or try a ready-made combination. The chance that they
                all happen appears here.
              </p>
            </div>
          ) : (
            <>
              <ul className="mt-3 flex flex-col gap-1.5">
                {picks.map((p) => (
                  <li key={selectionKey(p).key} className="flex items-center justify-between gap-2 rounded-[12px] bg-white/[0.04] px-3 py-2">
                    <span className="text-[13px] font-medium text-chalk">{describe(p, names)}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-[11.5px] tabular text-muted">{pc(comboProbability(grid, [p]), 0)}</span>
                      <button
                        type="button"
                        onClick={() => toggle(p)}
                        aria-label={`Remove ${describe(p, names)}`}
                        className="focus-ring rounded-md px-1.5 text-[15px] leading-none text-faint hover:text-chalk"
                      >
                        ×
                      </button>
                    </span>
                  </li>
                ))}
              </ul>

              {probability < 1e-6 ? (
                <p className="mt-5 rounded-[14px] border border-loss/30 bg-loss/[0.08] px-4 py-3 text-[13px] text-loss">
                  These can&rsquo;t all happen in the same match.
                </p>
              ) : (
                <>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-[16px] border border-neon/25 bg-neon/[0.06] px-4 py-3.5">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">Chance it all lands</p>
                      <p className="stat neon-text mt-1.5 text-[34px]">{pc(probability, probability < 0.1 ? 1 : 0)}</p>
                      <p className="mt-1 text-[11.5px] text-muted">About 1 in {Math.max(1, Math.round(1 / probability))}</p>
                    </div>
                    <div className="rounded-[16px] border border-white/[0.08] bg-white/[0.03] px-4 py-3.5">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">Fair odds</p>
                      <p className="stat mt-1.5 text-[34px] text-chalk">{odds ? odds.toFixed(2) : '—'}</p>
                      <p className="mt-1 text-[11.5px] text-muted">A price below this is worse than fair</p>
                    </div>
                  </div>
                  {naive !== null && Math.abs(naive - probability) > 0.002 && (
                    <p className="mt-3 text-[12px] leading-relaxed text-muted">
                      Multiplying the parts would give <span className="tabular text-silver">{pc(naive)}</span>. The real
                      figure is {probability > naive ? 'higher' : 'lower'} because these outcomes{' '}
                      {probability > naive ? 'tend to happen together' : 'tend to pull against each other'}.
                    </p>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={() => setPicks([])}
                className="focus-ring mt-4 text-[12px] font-medium text-muted underline-offset-4 hover:text-chalk hover:underline"
              >
                Clear all
              </button>
            </>
          )}

          <div className="mt-5 border-t border-white/[0.06] pt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Scores that count</p>
            <MiniGrid grid={grid} size={size} picks={picks} />
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-faint">
            Read off the same score table as the rest of this page, scaled to the published win, draw and loss
            chances. Fair odds are 1 ÷ probability, with no margin.
          </p>
        </div>
      </aside>
    </div>
  );
}

function ScorePicker({
  grid,
  size,
  picks,
  onPick,
  names,
}: {
  grid: number[][];
  size: number;
  picks: Selection[];
  onPick: (h: number, a: number) => void;
  names: Names;
}) {
  const chosen = picks.find((p) => p.kind === 'score') as Extract<Selection, { kind: 'score' }> | undefined;
  const max = Math.max(...grid.slice(0, size).flatMap((r) => r.slice(0, size)));
  return (
    <div className="overflow-x-auto">
      <div className="inline-grid min-w-full gap-1" style={{ gridTemplateColumns: `auto repeat(${size}, minmax(38px, 1fr))` }}>
        <span className="text-[10px] text-faint" title={`${names.home} down, ${names.away} across`}>H\A</span>
        {Array.from({ length: size }, (_, a) => (
          <span key={a} className="text-center text-[10.5px] font-semibold tabular text-faint">{a}</span>
        ))}
        {Array.from({ length: size }, (_, h) => (
          <div key={h} className="contents">
            <span className="pr-1 text-right text-[10.5px] font-semibold tabular leading-[34px] text-faint">{h}</span>
            {Array.from({ length: size }, (_, a) => {
              const p = grid[h][a];
              const on = chosen?.home === h && chosen?.away === a;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => onPick(h, a)}
                  aria-pressed={on}
                  aria-label={`${h}-${a}, ${pc(p)}`}
                  className={`focus-ring h-[34px] rounded-[8px] text-[10.5px] font-semibold tabular transition-all ${
                    on ? 'text-[#04120a] ring-2 ring-neon' : 'text-silver hover:ring-1 hover:ring-white/40'
                  }`}
                  style={{
                    background: on ? 'var(--neon)' : `rgba(255,255,255,${0.03 + (p / max) * 0.3})`,
                  }}
                >
                  {pc(p, p < 0.1 ? 1 : 0)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniGrid({ grid, size, picks }: { grid: number[][]; size: number; picks: Selection[] }) {
  return (
    <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }} aria-hidden>
      {Array.from({ length: size }, (_, h) =>
        Array.from({ length: size }, (_, a) => {
          const on = picks.length > 0 && picks.every((s) => satisfies(s, h, a));
          return (
            <span
              key={`${h}-${a}`}
              className="flex aspect-[1.6] items-center justify-center rounded-[5px] text-[9.5px] font-semibold tabular transition-colors"
              style={{
                background: on ? `rgba(28,223,51,${0.25 + Math.min(0.6, grid[h][a] * 5)})` : 'rgba(255,255,255,0.04)',
                color: on ? '#eafff0' : 'rgba(255,255,255,0.28)',
              }}
            >
              {h}-{a}
            </span>
          );
        }),
      )}
    </div>
  );
}
