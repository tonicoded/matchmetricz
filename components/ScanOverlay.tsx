'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Crest } from './ui';
import { stageAt, useRamp } from './ramp';
import { IconCheck, IconClose, IconScan } from './icons';

export interface ScanTarget {
  href: string;
  leagueName?: string;
  /** ISO instant. Formatted in the browser, so the time shown is the
   *  reader's own and never the server's. */
  kickoff?: string;
  home: { name: string; crest?: string };
  away: { name: string; crest?: string };
}

/** The stages, in the order the model actually runs them.
 *
 *  This is theatre over work that has already happened: the prediction is
 *  computed on the server and cached long before anybody presses the button.
 *  That is the honest way round. A progress bar tied to a real fetch would
 *  finish in 40ms on a warm cache and sit at 9 seconds on a cold one, which
 *  is the one thing a progress bar must never do. So the steps are named
 *  after real stages and the page they open is the real output.
 *
 *  `share` is how much of the bar each stage owns, weighted by how long that
 *  stage genuinely takes when nothing is cached. */
const STAGES: { label: string; detail: string; share: number }[] = [
  { label: 'Pulling the fixture', detail: 'Teams, kickoff, venue, state of play', share: 0.1 },
  { label: 'Fitting attack and defence', detail: 'Dixon-Coles over three seasons, time-decayed', share: 0.3 },
  { label: 'Rating both sides', detail: 'Elo from results, recent form, home and away splits', share: 0.16 },
  { label: 'Reading the market', detail: 'Bookmaker prices, margin removed', share: 0.14 },
  { label: 'Simulating the scoreline', detail: 'Every score from 0-0 to 8-8, weighted', share: 0.22 },
  { label: 'Writing it up', detail: 'Which input moved the number, and by how much', share: 0.08 },
];

const TOTAL_MS = 3400;
const SHARES = STAGES.map((stage) => stage.share);

function kickoffLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** The dial.
 *
 *  Sized in two steps rather than one. At 188px the head row came to 384px,
 *  which is wider than the panel on a 390px phone: the crests were squeezed
 *  under the ring and the "per cent" label landed on the team names. The
 *  viewBox does the scaling, so only the box changes. */
function Ring({ progress }: { progress: number }) {
  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative flex h-[146px] w-[146px] shrink-0 items-center justify-center sm:h-[188px] sm:w-[188px]">
      <span
        aria-hidden
        className="absolute inset-0 animate-breathe rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(28,223,51,0.26) 0%, transparent 68%)' }}
      />
      <svg viewBox="0 0 188 188" className="absolute inset-0 -rotate-90">
        <circle cx="94" cy="94" r={radius} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="6" />
        <circle
          cx="94"
          cy="94"
          r={radius}
          fill="none"
          stroke="url(#scan-ring)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
        />
        <defs>
          <linearGradient id="scan-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#00C21A" />
            <stop offset="60%" stopColor="#1CDF33" />
            <stop offset="100%" stopColor="#39FF14" />
          </linearGradient>
        </defs>
      </svg>
      <div className="relative text-center">
        <p className="stat text-[34px] text-chalk sm:text-[42px]">{Math.round(progress * 100)}</p>
        <p className="eyebrow mt-1 !text-[9px]">per cent</p>
      </div>
    </div>
  );
}

export function ScanOverlay({ target, onClose }: { target: ScanTarget; onClose: () => void }) {
  const router = useRouter();
  const progress = useRamp(true, TOTAL_MS);
  const current = stageAt(progress, SHARES);
  const done = progress >= 1;

  // Fetch the page while the animation plays, so the match opens instantly
  // when the ring closes rather than starting to load then.
  useEffect(() => {
    router.prefetch(target.href);
  }, [router, target.href]);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => router.push(target.href), 520);
    return () => clearTimeout(timer);
  }, [done, router, target.href]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const stages = useMemo(() => STAGES, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Scanning ${target.home.name} against ${target.away.name}`}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
    >
      <div className="absolute inset-0 bg-black/88 backdrop-blur-md" />

      <div className="panel relative w-full max-w-[560px] animate-rise-in overflow-hidden">
        <span aria-hidden className="panel-rim" />

        {/* The sweep. One thin band crossing the panel on a loop, which is
            what makes it read as scanning rather than loading. */}
        {!done && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-24 animate-sweep"
            style={{
              background:
                'linear-gradient(180deg, transparent, rgba(28,223,51,0.09) 45%, rgba(57,255,20,0.3) 50%, rgba(28,223,51,0.09) 55%, transparent)',
            }}
          />
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Stop the scan"
          className="focus-ring absolute right-3 top-3 z-10 rounded-[10px] p-2 text-faint transition-colors hover:text-chalk"
        >
          <IconClose className="h-4 w-4" />
        </button>

        <div className="relative px-5 pb-5 pt-7 sm:px-7 sm:pb-7">
          <div className="flex items-center justify-center gap-2">
            <IconScan className={`h-4 w-4 text-neon ${done ? '' : 'animate-pulse-live'}`} />
            <span className="eyebrow !text-neon">
              {done ? 'Scan complete' : 'Match scanner running'}
            </span>
          </div>

          <div className="mt-5 flex items-center justify-center gap-1.5 sm:gap-6">
            <Side team={target.home} />
            <Ring progress={progress} />
            <Side team={target.away} />
          </div>

          {target.leagueName && (
            <p className="mt-2 text-center text-[11.5px] text-faint">
              {target.leagueName}
              {target.kickoff ? ` · ${kickoffLabel(target.kickoff)}` : ''}
            </p>
          )}

          <ol className="mt-6 flex flex-col gap-0.5">
            {stages.map((stage, index) => {
              const state = done || index < current ? 'done' : index === current ? 'live' : 'queued';
              return (
                <li
                  key={stage.label}
                  className={`flex items-center gap-3 rounded-[10px] px-2.5 py-2 transition-colors ${
                    state === 'live' ? 'bg-neon/[0.07]' : ''
                  }`}
                >
                  <span
                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                      state === 'done'
                        ? 'border-neon/60 bg-neon/20 text-neon'
                        : state === 'live'
                          ? 'border-neon/60 text-neon'
                          : 'border-line-strong text-faint'
                    }`}
                  >
                    {state === 'done' ? (
                      <IconCheck className="h-[11px] w-[11px]" />
                    ) : state === 'live' ? (
                      <span className="h-[6px] w-[6px] animate-pulse-live rounded-full bg-neon" />
                    ) : (
                      <span className="h-[5px] w-[5px] rounded-full bg-white/15" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-[12.5px] font-medium ${
                        state === 'queued' ? 'text-faint' : 'text-chalk'
                      }`}
                    >
                      {stage.label}
                    </span>
                    {state === 'live' && (
                      <span className="block truncate text-[11px] text-muted">{stage.detail}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="mt-5 h-[3px] overflow-hidden rounded-full bg-white/[0.06]">
            <span
              className="block h-full rounded-full transition-[width] duration-150 ease-out"
              style={{
                width: `${progress * 100}%`,
                background: 'linear-gradient(90deg, #00C21A, #39FF14)',
              }}
            />
          </div>

          <p className="mt-3 text-center text-[11px] text-faint">
            {done
              ? 'Opening the full breakdown'
              : 'Every step above is a stage the model really runs. Press Escape to stop.'}
          </p>
        </div>
      </div>
    </div>
  );
}

function Side({ team }: { team: { name: string; crest?: string } }) {
  return (
    <div className="flex w-[66px] shrink-0 flex-col items-center gap-2 text-center sm:w-[104px]">
      <Crest src={team.crest} alt={team.name} size={38} />
      <p className="w-full truncate text-[11.5px] font-medium text-silver sm:text-[12px]">
        {team.name}
      </p>
    </div>
  );
}
