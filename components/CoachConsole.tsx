'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Crest } from './ui';
import { stageAt, useRamp } from './ramp';
import { IconArrow, IconCheck, IconSend, IconSpark } from './icons';
import type { CoachSeed } from './Coach';

/** The AI coach, full page, as a demo.
 *
 *  Nothing here calls a model. Pressing a question runs the same ramp the
 *  match scanner uses and then replays a written answer at typing speed, so
 *  the shape of the feature can be judged before anything is wired up. The
 *  panel says so on its face rather than in a comment, because a chat box
 *  that invents football facts and does not admit it is the worst thing this
 *  app could ship.
 *
 *  Every number inside the answers comes from the real prediction for the
 *  selected fixture, so the demo never contradicts the model. */

export interface CoachFixture extends CoachSeed {
  id: string;
  href: string;
  leagueName?: string;
  homeCrest?: string;
  awayCrest?: string;
}

/** What the coach claims to be doing while it "reads" a match. Named after
 *  real stages, because they are the stages that produced the numbers it is
 *  about to quote. */
const STAGES = [
  { label: 'Reading the fixture', share: 0.18 },
  { label: 'Pulling the model output', share: 0.26 },
  { label: 'Ranking what moved the number', share: 0.32 },
  { label: 'Putting it in words', share: 0.24 },
];
const SHARES = STAGES.map((stage) => stage.share);
const TOTAL_MS = 1900;

function scriptFor(fixture: CoachFixture) {
  return [
    {
      q: `Why are ${fixture.home} favourites?`,
      a: `${fixture.homePct} ${fixture.home}, ${fixture.drawPct} draw, ${fixture.awayPct} ${fixture.away}. ${
        fixture.topFactor ?? 'The attack and defence fit does most of the work here.'
      } The predicted scoreline is ${fixture.score}, which is the single most likely result rather than an average of them.`,
    },
    {
      q: 'How confident is that, really?',
      a: `Less than it sounds. ${fixture.homePct} means that if this match were played a hundred times we would expect that result in roughly that many of them. The other two outcomes are not upsets. They are the rest of the distribution, and they add up to most of it.`,
    },
    {
      q: 'Where does the number come from?',
      a: 'Four inputs, pooled in log-odds. A Dixon-Coles fit of attack and defence over three seasons with older matches weighted down, an Elo rating built from results, recent form split by home and away, and the bookmaker price with the margin taken out. The weights were set by walk-forward backtest, not by taste.',
    },
    {
      q: 'What would change your mind?',
      a: 'Team news, mostly. The model reads results, ratings, form, venue and the market. It does not know who is injured until the sheets land about an hour before kickoff, and it cannot read a press conference. If a side is missing three starters, the number you see has not heard about it.',
    },
    {
      q: 'Should I bet on it?',
      a: 'That is not what this is. These are probability estimates with a measured track record, and over the window we tested the closing market beat them slightly more often than they beat it. Treat the number as a reading, not a tip.',
    },
  ];
}

function useTypewriter(text: string, active: boolean, speed = 12) {
  const [shown, setShown] = useState('');
  useEffect(() => {
    if (!active) {
      setShown('');
      return;
    }
    setShown('');
    let index = 0;
    const timer = setInterval(() => {
      index += 3;
      setShown(text.slice(0, index));
      if (index >= text.length) clearInterval(timer);
    }, speed);
    return () => clearInterval(timer);
  }, [text, active, speed]);
  return shown;
}

export function CoachConsole({ fixtures }: { fixtures: CoachFixture[] }) {
  const [picked, setPicked] = useState(0);
  const fixture = fixtures[picked];
  const script = useMemo(() => scriptFor(fixture), [fixture]);

  const [asked, setAsked] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  const progress = useRamp(reading, TOTAL_MS);
  const stage = stageAt(progress, SHARES);

  const answer = asked === null ? '' : script[asked].a;
  const typed = useTypewriter(answer, asked !== null && !reading);

  // The ramp ends itself. Watching `progress` keeps the two in step without a
  // second timer that could drift away from the animation.
  useEffect(() => {
    if (reading && progress >= 1) {
      const id = setTimeout(() => setReading(false), 180);
      return () => clearTimeout(id);
    }
  }, [reading, progress]);

  const ask = (index: number) => {
    setAsked(index);
    setReading(true);
  };

  const switchTo = (index: number) => {
    setPicked(index);
    setAsked(null);
    setReading(false);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
      <section className="panel flex min-h-[460px] flex-col p-4 sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <span className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full border border-neon/35 bg-neon/[0.08]">
              <span
                aria-hidden
                className="absolute inset-0 animate-breathe rounded-full"
                style={{ background: 'radial-gradient(circle, rgba(28,223,51,0.3), transparent 70%)' }}
              />
              <IconSpark className="relative h-[18px] w-[18px] text-neon" />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-chalk">AI Coach</span>
              <span className="block truncate text-[11.5px] text-muted">
                {fixture.home} v {fixture.away}
                {fixture.leagueName ? ` · ${fixture.leagueName}` : ''}
              </span>
            </span>
          </span>
          <span className="chip !bg-white/[0.06] !text-[10.5px] uppercase tracking-wide !text-muted">
            Preview
          </span>
        </header>

        <div className="flex-1 py-4">
          {asked === null ? (
            <Bubble>
              Ask me about this match. I read the model&apos;s output for it and tell you which
              inputs moved the number, in words rather than coefficients. Pick a question to see
              how it reads.
            </Bubble>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="ml-auto max-w-[80%] rounded-[14px] rounded-br-[4px] bg-white/[0.07] px-3.5 py-2.5 text-[12.5px] text-chalk">
                {script[asked].q}
              </p>
              {reading ? (
                <Reading progress={progress} stage={stage} />
              ) : (
                <Bubble>
                  {typed}
                  {typed.length < answer.length && (
                    <span className="ml-0.5 inline-block h-[13px] w-[2px] translate-y-[2px] animate-pulse-live bg-neon" />
                  )}
                </Bubble>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-line pt-4">
          {script.map((entry, index) => (
            <button
              key={entry.q}
              type="button"
              onClick={() => ask(index)}
              data-active={asked === index}
              className="focus-ring pill !text-[11.5px]"
            >
              {entry.q}
            </button>
          ))}
        </div>

        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(event) => event.preventDefault()}
        >
          <input
            readOnly
            placeholder="Free typing is not wired up yet"
            className="focus-ring inset h-[40px] min-w-0 flex-1 cursor-not-allowed px-3.5 text-[12.5px] text-muted placeholder:text-faint"
            aria-label="Ask the coach (not available in this preview)"
          />
          <button
            type="submit"
            disabled
            aria-label="Sending is not available in this preview"
            className="focus-ring btn-glow flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[12px] opacity-60"
          >
            <IconSend className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-2.5 text-[11px] leading-snug text-faint">
          This is a preview. The answers are written, not generated, and the figures in them are
          read straight off the model&apos;s output for the selected fixture.{' '}
          <Link href={fixture.href} className="focus-ring text-silver underline-offset-2 hover:underline">
            Open the full breakdown
          </Link>
          .
        </p>
      </section>

      <section className="card flex flex-col p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
          Pick a fixture
        </p>
        <ul className="mt-3 flex flex-col gap-1">
          {fixtures.map((entry, index) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => switchTo(index)}
                aria-current={index === picked ? 'true' : undefined}
                className={`focus-ring flex w-full items-center gap-2.5 rounded-[11px] px-2.5 py-2 text-left transition-colors ${
                  index === picked ? 'bg-white/[0.07]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <span className="flex shrink-0 items-center -space-x-1.5">
                  <Crest src={entry.homeCrest} alt={entry.home} size={20} />
                  <Crest src={entry.awayCrest} alt={entry.away} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-[12.5px] font-medium ${
                      index === picked ? 'text-chalk' : 'text-silver'
                    }`}
                  >
                    {entry.home} v {entry.away}
                  </span>
                  <span className="block truncate text-[10.5px] text-faint">
                    {entry.leagueName ?? ''}
                  </span>
                </span>
                <span className="stat shrink-0 text-[12px] text-muted">{entry.homePct}</span>
              </button>
            </li>
          ))}
        </ul>
        <Link
          href="/scanner"
          className="focus-ring group mt-auto inline-flex items-center gap-1.5 pt-4 text-[12px] font-medium text-muted transition-colors hover:text-chalk"
        >
          Run the full scanner instead
          <IconArrow className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </section>
    </div>
  );
}

function Bubble({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[82%] rounded-[14px] rounded-tl-[4px] border border-line bg-white/[0.03] px-3.5 py-3 text-[12.5px] leading-relaxed text-silver">
      {children}
    </p>
  );
}

/** The 0 → 100% read, in the scanner's own language but at a conversational
 *  length. Four lines, not six, because nobody waits three seconds for a
 *  sentence. */
function Reading({ progress, stage }: { progress: number; stage: number }) {
  return (
    <div className="inset max-w-[82%] p-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] font-medium text-chalk">{STAGES[stage].label}</p>
        <p className="stat text-[12px] text-neon">{Math.round(progress * 100)}%</p>
      </div>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/[0.07]">
        <div
          className="h-full rounded-full bg-neon transition-[width] duration-100"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      <ul className="mt-3 flex flex-col gap-1">
        {STAGES.map((entry, index) => (
          <li
            key={entry.label}
            className={`flex items-center gap-2 text-[11px] ${
              index < stage ? 'text-muted' : index === stage ? 'text-silver' : 'text-faint'
            }`}
          >
            {index < stage ? (
              <IconCheck className="h-3 w-3 shrink-0 text-neon" />
            ) : (
              <span
                aria-hidden
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  index === stage ? 'animate-pulse-live bg-neon' : 'bg-white/20'
                }`}
              />
            )}
            {entry.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
