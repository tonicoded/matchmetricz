import { Suspense } from 'react';
import { Card, CardHeader, Empty, PageHeader, SkeletonRows, pct } from '@/components/ui';
import { IconInfo, IconScales, IconTarget } from '@/components/icons';
import { soft } from '@/lib/providers/http';
import { trackRecord } from '@/lib/model/track-record';
import { MODEL_VERSION } from '@/lib/model/blend';
import type { TrackRecord } from '@/lib/types';

export const revalidate = 21600;
export const maxDuration = 60;

export const metadata = {
  title: 'Track record',
  description: 'How often the MatchMetricz model is right, measured by walk-forward replay against the bookmaker baseline.',
};

export default function TrackRecordPage() {
  return (
    <div>
      <PageHeader
        title="Track record"
        subtitle="Published in full, including where the model loses. Nothing on this page is typed in by hand — it is recomputed from scratch every six hours."
      />

      <Method />

      <Suspense
        fallback={
          <div className="mt-5 flex flex-col gap-5">
            <Card><SkeletonRows rows={3} height="h-20" /></Card>
            <Card><SkeletonRows rows={7} height="h-10" /></Card>
          </div>
        }
      >
        <Results />
      </Suspense>
    </div>
  );
}

function Method() {
  return (
    <Card className="border-neon/15 bg-forest/35">
      <div className="flex gap-3 p-4 sm:p-5">
        <IconInfo className="mt-0.5 h-[18px] w-[18px] shrink-0 text-neon" />
        <div className="min-w-0 text-[12.5px] leading-relaxed text-muted">
          <p className="font-semibold text-chalk">How this is measured</p>
          <p className="mt-1.5">
            For every finished match in the last six months, the model is refitted on results that
            were complete <em>before</em> that kickoff, then asked to predict it cold. No future
            result reaches a forecast, so these numbers are what the app would have published on the
            day. The comparison column is &ldquo;always back the bookmaker&rsquo;s favourite&rdquo;,
            priced from closing odds.
          </p>
          <p className="mt-2">
            A realistic ceiling for 1X2 football forecasting is roughly 50–55%. If you see a service
            claiming 70%, it is either counting differently or not counting at all.
          </p>
        </div>
      </div>
    </Card>
  );
}

async function Results() {
  const record = await soft(() => trackRecord(), null, 'track record');

  if (!record || record.overall.matches === 0) {
    return (
      <Card className="mt-5">
        <Empty
          title="The track record could not be computed"
          detail="The historical results feed did not answer. This page recomputes on its own and will fill in shortly."
        />
      </Card>
    );
  }

  return (
    <div className="mt-5 flex flex-col gap-5">
      <Headline record={record} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <ByLeague record={record} />
        <Calibration record={record} />
      </div>

      <Recent record={record} />

      <p className="text-[11.5px] leading-relaxed text-faint">
        Model {MODEL_VERSION} · {record.overall.matches} matches scored · recomputed{' '}
        <time dateTime={record.updatedAt} suppressHydrationWarning>
          {new Date(record.updatedAt).toLocaleString()}
        </time>
        . Champions League fixtures are excluded from scoring: there is no free historical results
        feed for European competition, so we cannot grade it honestly.
      </p>
    </div>
  );
}

function Headline({ record }: { record: TrackRecord }) {
  const { overall } = record;
  const beatsMarket = overall.baselineAccuracy !== undefined && overall.accuracy > overall.baselineAccuracy;

  const cards = [
    {
      label: '1X2 correct',
      value: pct(overall.accuracy, 1),
      note: `${overall.correct} of ${overall.matches} matches`,
      accent: true,
    },
    {
      label: 'Bookmaker favourite',
      value: overall.baselineAccuracy !== undefined ? pct(overall.baselineAccuracy, 1) : '—',
      note: 'the benchmark to beat',
      accent: false,
    },
    {
      label: 'Brier score',
      value: overall.brier.toFixed(4),
      note: overall.baselineBrier ? `market ${overall.baselineBrier.toFixed(4)} · lower is better` : 'lower is better',
      accent: false,
    },
    {
      label: 'Log loss',
      value: overall.logLoss.toFixed(4),
      note: 'lower is better',
      accent: false,
    },
  ];

  return (
    <Card>
      <CardHeader title="Overall" icon={<IconTarget className="h-4 w-4" />} />
      <div className="grid gap-4 px-4 py-4 sm:grid-cols-2 sm:px-5 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label}>
            <p
              className={`font-display text-[34px] font-extrabold italic leading-none tabular ${
                card.accent ? 'brand-text' : 'text-chalk'
              }`}
            >
              {card.value}
            </p>
            <p className="mt-1.5 text-[12px] font-medium text-silver">{card.label}</p>
            <p className="text-[11px] text-faint">{card.note}</p>
          </div>
        ))}
      </div>
      <p className="border-t border-line px-4 py-3 text-[12px] leading-relaxed text-muted sm:px-5">
        {beatsMarket ? (
          <>
            Over this window the model edged the closing favourite. That gap is small and it moves
            around — treat it as noise until it holds over several seasons.
          </>
        ) : (
          <>
            Over this window the closing market was the sharper forecaster. That is the normal
            result: bookmakers price in team news and money flow that a public model cannot see. The
            value here is the reasoning and the calibration, not beating the line.
          </>
        )}
      </p>
    </Card>
  );
}

function ByLeague({ record }: { record: TrackRecord }) {
  return (
    <Card>
      <CardHeader title="By competition" icon={<IconScales className="h-4 w-4" />} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-[12.5px]">
          <thead>
            <tr className="text-[10.5px] uppercase tracking-wide text-faint">
              <th className="py-2 pl-4 pr-2 text-left font-medium sm:pl-5">League</th>
              <th className="py-2 px-2 text-right font-medium">N</th>
              <th className="py-2 px-2 text-right font-medium">Correct</th>
              <th className="py-2 px-2 text-right font-medium">Market</th>
              <th className="py-2 px-2 text-right font-medium">Brier</th>
              <th className="py-2 pl-2 pr-4 text-right font-medium sm:pr-5">Log loss</th>
            </tr>
          </thead>
          <tbody>
            {record.byLeague.map((row) => {
              const ahead = row.baselineAccuracy !== undefined && row.accuracy > row.baselineAccuracy;
              return (
                <tr key={row.scope} className="border-t border-line">
                  <td className="py-2.5 pl-4 pr-2 font-medium text-silver sm:pl-5">{row.scope}</td>
                  <td className="py-2.5 px-2 text-right tabular text-faint">{row.matches}</td>
                  <td className={`py-2.5 px-2 text-right font-semibold tabular ${ahead ? 'text-neon' : 'text-chalk'}`}>
                    {pct(row.accuracy, 1)}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular text-muted">
                    {row.baselineAccuracy !== undefined ? pct(row.baselineAccuracy, 1) : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular text-muted">{row.brier.toFixed(3)}</td>
                  <td className="py-2.5 pl-2 pr-4 text-right tabular text-muted sm:pr-5">{row.logLoss.toFixed(3)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** Reliability curve. When a forecast says 60%, does it happen 60% of the time? */
function Calibration({ record }: { record: TrackRecord }) {
  const bins = record.calibration.filter((bin) => bin.count >= 20);

  return (
    <Card>
      <CardHeader title="Calibration" />
      {bins.length === 0 ? (
        <Empty title="Not enough matches yet" detail="The reliability curve needs more scored matches before it means anything." />
      ) : (
        <div className="flex flex-col gap-2.5 px-4 py-4 sm:px-5">
          {bins.map((bin) => {
            const drift = bin.actual - bin.predicted;
            const good = Math.abs(drift) < 0.05;
            return (
              <div key={bin.bucket} className="flex items-center gap-3">
                <span className="w-[58px] shrink-0 text-[11px] tabular text-faint">{bin.bucket}</span>
                <div className="relative h-5 flex-1 overflow-hidden rounded-[6px] bg-white/[0.04]">
                  {/* Grey bar: what was forecast. Green bar: what happened. */}
                  <span
                    className="absolute inset-y-0 left-0 rounded-[6px] bg-white/[0.14]"
                    style={{ width: `${bin.predicted * 100}%` }}
                  />
                  <span
                    className="absolute inset-y-[5px] left-0 rounded-[3px]"
                    style={{
                      width: `${bin.actual * 100}%`,
                      background: good ? 'var(--brand-gradient)' : 'rgba(255,77,77,0.65)',
                    }}
                  />
                </div>
                <span className="w-[72px] shrink-0 text-right text-[11px] tabular text-muted">
                  {pct(bin.actual, 0)} <span className="text-faint">/ {pct(bin.predicted, 0)}</span>
                </span>
              </div>
            );
          })}
          <p className="mt-1 text-[11.5px] leading-relaxed text-faint">
            Grey is what the model forecast, the bar inside is what actually happened. The closer
            they match, the more a stated percentage can be taken at face value. Buckets with fewer
            than 20 observations are hidden.
          </p>
        </div>
      )}
    </Card>
  );
}

function Recent({ record }: { record: TrackRecord }) {
  if (!record.recent.length) return null;
  return (
    <Card>
      <CardHeader title="Most recently graded" />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-[12.5px]">
          <thead>
            <tr className="text-[10.5px] uppercase tracking-wide text-faint">
              <th className="py-2 pl-4 pr-2 text-left font-medium sm:pl-5">Match</th>
              <th className="py-2 px-2 text-right font-medium">Date</th>
              <th className="py-2 px-2 text-right font-medium">Called</th>
              <th className="py-2 px-2 text-right font-medium">Confidence</th>
              <th className="py-2 pl-2 pr-4 text-right font-medium sm:pr-5">Result</th>
            </tr>
          </thead>
          <tbody>
            {record.recent.slice(0, 15).map((row) => (
              <tr key={row.matchId} className="border-t border-line">
                <td className="py-2.5 pl-4 pr-2 truncate text-silver sm:pl-5">{row.label}</td>
                <td className="py-2.5 px-2 text-right tabular text-faint">
                  <time dateTime={row.kickoff} suppressHydrationWarning>
                    {new Date(row.kickoff).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                  </time>
                </td>
                <td className="py-2.5 px-2 text-right tabular text-muted">{row.predicted}</td>
                <td className="py-2.5 px-2 text-right tabular text-muted">{pct(row.probability)}</td>
                <td className="py-2.5 pl-2 pr-4 text-right sm:pr-5">
                  <span
                    className={`inline-flex h-[22px] min-w-[46px] items-center justify-center gap-1 rounded-[6px] px-2 text-[11px] font-semibold ${
                      row.hit ? 'bg-neon/15 text-neon' : 'bg-loss/15 text-loss'
                    }`}
                  >
                    {row.actual} {row.hit ? '✓' : '✗'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-4 py-3 text-[11.5px] leading-relaxed text-faint sm:px-5">
        Misses are listed alongside hits. A model that only showed its wins would not be worth
        reading.
      </p>
    </Card>
  );
}
