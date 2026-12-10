'use client';

import { useEffect, useRef, useState } from 'react';
import { IconSend, IconSpark } from './icons';

/** The AI coach, as a demo.
 *
 *  Nothing here calls a model. It replays three written answers at typing
 *  speed so the shape of the feature can be judged before anything is wired
 *  up, and it says so on the panel rather than in a comment, because a chat
 *  box that invents football facts and does not admit it is the worst thing
 *  this app could ship.
 *
 *  The numbers inside the answers are passed in from the real prediction on
 *  the page, so the demo is at least not contradicting the model beside it. */
export interface CoachSeed {
  home: string;
  away: string;
  homePct: string;
  drawPct: string;
  awayPct: string;
  score: string;
  topFactor?: string;
}

function scriptFor(seed: CoachSeed | null) {
  if (!seed) {
    return [
      {
        q: 'What are you looking at right now?',
        a: 'Nothing is scheduled in the next few days, so there is no fixture to talk through. Once a match is on the board I can walk you through where the number comes from.',
      },
    ];
  }
  return [
    {
      q: `Why do you make ${seed.home} favourites?`,
      a: `${seed.homePct} ${seed.home}, ${seed.drawPct} draw, ${seed.awayPct} ${seed.away}. ${
        seed.topFactor ?? 'The attack and defence fit does most of the work here.'
      } The predicted scoreline is ${seed.score}, which is the single most likely result rather than an average.`,
    },
    {
      q: 'How confident is that?',
      a: `Less than it sounds. ${seed.homePct} means that if this match were played a hundred times, we would expect that result in about that many of them. The other outcomes are not upsets, they are the rest of the distribution.`,
    },
    {
      q: 'What would change your mind?',
      a: 'Team news, mostly. The model reads results, ratings, form, venue and the market price. It does not know who is injured until the sheets land about an hour before kickoff, and it cannot read a press conference.',
    },
  ];
}

function useTypewriter(text: string, active: boolean, speed = 14) {
  const [shown, setShown] = useState('');
  useEffect(() => {
    if (!active) {
      setShown('');
      return;
    }
    setShown('');
    let index = 0;
    const timer = setInterval(() => {
      index += 2;
      setShown(text.slice(0, index));
      if (index >= text.length) clearInterval(timer);
    }, speed);
    return () => clearInterval(timer);
  }, [text, active, speed]);
  return shown;
}

export function CoachPanel({ seed }: { seed: CoachSeed | null }) {
  const script = scriptFor(seed);
  const [step, setStep] = useState<number | null>(null);
  const [thinking, setThinking] = useState(false);
  const answer = script[step ?? 0]?.a ?? '';
  const typed = useTypewriter(answer, step !== null && !thinking);
  const asked = useRef<number[]>([]);

  const ask = (index: number) => {
    asked.current = [...asked.current, index];
    setStep(index);
    setThinking(true);
    setTimeout(() => setThinking(false), 620);
  };

  return (
    <div className="flex h-full flex-col p-4">
      <div className="flex items-start gap-3">
        <span className="relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-neon/35 bg-neon/[0.08]">
          <span
            aria-hidden
            className="absolute inset-0 animate-breathe rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(28,223,51,0.3), transparent 70%)' }}
          />
          <IconSpark className="relative h-[18px] w-[18px] text-neon" />
        </span>
        <div className="min-w-0 flex-1 rounded-[14px] rounded-tl-[4px] border border-line bg-white/[0.03] px-3.5 py-3">
          {step === null ? (
            <p className="text-[12.5px] leading-relaxed text-silver">
              Ask me anything about the fixtures on this page. Pick a question to see how it reads.
            </p>
          ) : thinking ? (
            <p className="flex items-center gap-1.5 py-1" aria-label="Thinking">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="h-1.5 w-1.5 animate-pulse-live rounded-full bg-neon/70"
                  style={{ animationDelay: `${dot * 160}ms` }}
                />
              ))}
            </p>
          ) : (
            <p className="text-[12.5px] leading-relaxed text-silver">
              {typed}
              {typed.length < answer.length && (
                <span className="ml-0.5 inline-block h-[13px] w-[2px] translate-y-[2px] animate-pulse-live bg-neon" />
              )}
            </p>
          )}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap gap-1.5">
        {script.map((entry, index) => (
          <button
            key={entry.q}
            type="button"
            onClick={() => ask(index)}
            data-active={step === index}
            className="focus-ring pill !text-[11.5px]"
          >
            {entry.q}
          </button>
        ))}
      </div>

      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          ask((step === null ? -1 : step) + 1 >= script.length ? 0 : (step ?? -1) + 1);
        }}
      >
        <input
          readOnly
          placeholder="Free typing is not wired up yet"
          className="focus-ring inset h-[38px] min-w-0 flex-1 cursor-not-allowed px-3.5 text-[12.5px] text-muted placeholder:text-faint"
          aria-label="Ask the coach (not available in this preview)"
        />
        <button
          type="submit"
          aria-label="Play the next scripted answer"
          className="focus-ring btn-glow flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px]"
        >
          <IconSend className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
