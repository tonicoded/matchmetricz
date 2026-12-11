import type { Match, Prediction } from '@/lib/types';
import { callOf, oneIn, summarize, tierOf, verdictHeadline } from '@/lib/explain';
import { Crest, shownProbabilities } from '../ui';
import { ConfidenceGauge, Hint, Kpi } from './parts';
import type { Tones } from './tone';

const pc = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;

/** The answer first, and then the answer in words.
 *
 *  This is the panel a reader who stops scrolling here should be able to
 *  stop on: who, how likely, how clear-cut, what score, how many goals, and
 *  four or five sentences that say the same thing without a single chart. */
export function Verdict({ match, prediction, tones }: { match: Match; prediction: Prediction; tones: Tones }) {
  const names = { home: match.home.shortName, away: match.away.shortName };
  const p = shownProbabilities(prediction);
  const call = callOf(p);
  const tier = tierOf(p);
  const lines = summarize(prediction, names);
  const top = (prediction.live?.topScorelines ?? prediction.topScorelines)[0];
  const xg = prediction.live?.expectedFinal ?? prediction.expectedGoals;
  const pickTeam = call === 'home' ? match.home : call === 'away' ? match.away : null;
  const pickTone = call === 'home' ? tones.home : call === 'away' ? tones.away : '#D6DAD8';

  return (
    <section id="verdict" className="rim-neon card scroll-mt-[140px] overflow-hidden !rounded-[28px]">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(closest-side, rgba(28,223,51,0.16), transparent)' }}
      />
      <div className="relative grid gap-0 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Left: the call */}
        <div className="p-5 sm:p-8">
          <p className="section-kicker">
            <b>00</b>
            <span aria-hidden className="h-px w-6 bg-white/20" />
            {prediction.live ? 'The verdict, live' : match.state === 'post' ? 'The verdict, before kick-off' : 'The verdict'}
          </p>

          {match.state === 'post' && match.result && (
            <div>
              <Outcome call={call} result={match.result} />
            </div>
          )}

          <div className="mt-5 flex items-center gap-4">
            {pickTeam ? (
              <span
                className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[20px] border border-white/10 bg-black/30 sm:h-[76px] sm:w-[76px]"
                style={{ boxShadow: `0 0 34px -6px ${pickTone}` }}
              >
                <Crest src={pickTeam.crest} alt={pickTeam.shortName} size={46} />
              </span>
            ) : (
              <span className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[20px] border border-white/10 bg-white/[0.04] text-[26px] font-bold text-silver sm:h-[76px] sm:w-[76px]">
                =
              </span>
            )}
            <div className="min-w-0">
              <h2 className="display text-[34px] leading-[0.95] sm:text-[52px]">
                <span className="neon-text">{verdictHeadline(p, names)}</span>
              </h2>
              <p className="mt-2 text-[13.5px] text-silver">
                <span className="stat text-[15px] text-chalk">{pc(p[call])}</span> chance ·{' '}
                {oneIn(p[call]).replace('about ', 'roughly ')}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[18px] border border-white/[0.07] bg-black/25 px-4 py-3.5">
            <ConfidenceGauge level={tier.level} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[14px] font-semibold text-chalk">
                {tier.label}
                <Hint>
                  How clear-cut the call is, read off the leading probability: under 42% is a toss-up,
                  then slight edge, favourite, strong favourite, and above 75% heavy favourite.
                </Hint>
              </p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{tier.blurb}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
            <Kpi
              label="Likeliest score"
              value={top ? `${top.home}–${top.away}` : '—'}
              note={top ? `${pc(top.probability, 1)} · ${oneIn(top.probability)}` : undefined}
              hint="The single most probable exact result. Even the top score rarely tops 15%: football has a lot of possible scorelines."
            />
            <Kpi
              label={prediction.live ? 'Expected final' : 'Expected goals'}
              value={`${xg.home.toFixed(1)}–${xg.away.toFixed(1)}`}
              note={`${(xg.home + xg.away).toFixed(1)} goals in total`}
              hint="Expected goals: the average number of goals each side would score if this match were played many times."
            />
            <Kpi
              label="Over 2.5 goals"
              value={pc(prediction.over25)}
              note={`Under ${pc(1 - prediction.over25)}`}
              hint="The chance the match has three goals or more in total."
            />
            <Kpi
              label="Both teams score"
              value={pc(prediction.btts)}
              note={`Clean sheet ${pc(1 - prediction.btts)}`}
              hint="The chance that each side scores at least once."
            />
          </div>
        </div>

        {/* Right: in words */}
        <div className="border-t border-white/[0.07] bg-black/20 p-5 sm:p-8 xl:border-l xl:border-t-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">In plain English</p>
          <ol className="mt-4 flex flex-col gap-3.5">
            {lines.map((line, index) => (
              <li key={index} className="flex gap-3.5">
                <span className="mt-[1px] flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border border-neon/30 bg-neon/[0.08] text-[11px] font-bold tabular text-neon">
                  {index + 1}
                </span>
                <p className="text-[14px] leading-relaxed text-silver sm:text-[14.5px]">{line}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 rounded-[14px] border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[12px] leading-relaxed text-muted">
            A probability is not a promise. {pc(p[call])} means that if this match were played a hundred
            times, this result would come up about {Math.round(p[call] * 100)} times, and the other{' '}
            {100 - Math.round(p[call] * 100)} would go another way.
          </p>
        </div>
      </div>
    </section>
  );
}

/** After the whistle: did the call land? Stated plainly either way. */
function Outcome({ call, result }: { call: 'home' | 'draw' | 'away'; result: '1' | 'X' | '2' }) {
  const actual = result === '1' ? 'home' : result === '2' ? 'away' : 'draw';
  const hit = actual === call;
  return (
    <p
      className={`mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${
        hit ? 'bg-neon/[0.12] text-neon' : 'bg-white/[0.06] text-silver'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${hit ? 'bg-neon' : 'bg-loss'}`} />
      {hit ? 'Full time: the call was right' : 'Full time: it went another way'}
    </p>
  );
}
