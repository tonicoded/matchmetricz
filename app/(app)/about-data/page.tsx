import { Card, CardHeader, PageHeader } from '@/components/ui';
import { IconInfo, IconScales } from '@/components/icons';
import { LEAGUES } from '@/lib/config/leagues';
import { NEWS_SOURCES } from '@/lib/providers/news';
import { BLEND, MODEL_VERSION } from '@/lib/model/blend';
import { FIT_DEFAULTS } from '@/lib/model/dixon-coles';
import { ELO_DEFAULTS } from '@/lib/model/elo';

export const revalidate = 86400;

export const metadata = {
  title: 'About the data',
  description: 'Every source MatchMetricz uses, what it is used for, and how the model is built.',
};

const SOURCES = [
  {
    name: 'ESPN site API',
    url: 'https://site.api.espn.com',
    used: 'Fixtures, live scores, league tables, club crests, bookmaker moneylines, head-to-head and recent form.',
    terms: 'Public but undocumented. It can change shape without notice, which is why every response is schema-checked and every widget degrades on its own.',
    critical: true,
  },
  {
    name: 'football-data.co.uk',
    url: 'https://www.football-data.co.uk',
    used: 'The training set: several seasons of results per league with shots, cards, closing odds and expected goals. This is what the model is fitted on and graded against.',
    terms: 'Free, static CSV files, no key. Downloaded through our server and cached, never from your browser.',
    critical: true,
  },
  {
    name: 'Google News RSS',
    url: 'https://news.google.com',
    used: 'Widens the news feed to every publisher indexing a league, and finds coverage of a specific fixture.',
    terms: 'Public RSS. We show a headline, a source and a link — never the article body.',
    critical: false,
  },
  {
    name: 'Publisher RSS feeds',
    url: '',
    used: `Direct feeds so good sources are not buried: ${NEWS_SOURCES.filter((s) => s !== 'Google News (aggregating every indexed publisher)').join(', ')}.`,
    terms: 'Public RSS, read at a polite rate and cached for fifteen minutes.',
    critical: false,
  },
  {
    name: 'ClubElo',
    url: 'http://api.clubelo.com',
    used: 'Optional cross-check on team strength.',
    terms: 'Free, but plain HTTP and frequently unreachable — so the model never depends on it. We compute our own Elo ratings from match history instead, which is deterministic and can be replayed in the backtest.',
    critical: false,
  },
];

export default function AboutDataPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="About the data"
        subtitle="Every number in this app traces back to a free, public source. Here they all are, including the ones that let us down."
      />

      <div className="flex flex-col gap-5">
        <Card>
          <CardHeader title="Sources" icon={<IconInfo className="h-4 w-4" />} />
          <ul className="divide-y divide-line">
            {SOURCES.map((source) => (
              <li key={source.name} className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="text-[13.5px] font-semibold text-chalk">{source.name}</h3>
                  {source.critical && (
                    <span className="chip !border-neon/30 !text-neon">Required</span>
                  )}
                  {source.url && (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="ml-auto text-[11.5px] text-muted underline decoration-line underline-offset-2 hover:text-neon"
                    >
                      {source.url.replace(/^https?:\/\//, '')}
                    </a>
                  )}
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-silver">{source.used}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">{source.terms}</p>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-4 py-3 text-[11.5px] leading-relaxed text-faint sm:px-5">
            Your browser never contacts any of these directly. Every request goes through our own
            API, cached and rate-limited, so one popular page cannot get the whole app blocked.
          </p>
        </Card>

        <Card>
          <CardHeader title="How the model works" icon={<IconScales className="h-4 w-4" />} />
          <div className="flex flex-col gap-4 px-4 py-4 text-[12.5px] leading-relaxed text-muted sm:px-5">
            <Step
              n={1}
              title="A goals model, per league"
              body={`Dixon-Coles: every club gets an attack and a defence strength, the league gets a home advantage, and a correction handles the fact that 0-0 and 1-1 happen more often than independent Poisson expects. Older matches count less (decay ${FIT_DEFAULTS.decay} per day), and clubs with few matches are pulled towards the league average so a hot start cannot masquerade as quality.`}
            />
            <Step
              n={2}
              title="Context nudges the supremacy"
              body={`Elo strength, recent form, home and away records, head to head, rest days and table position each shift the expected-goals gap between the two sides. Head to head is deliberately small — squads turn over and ten meetings is a tiny sample.`}
            />
            <Step
              n={3}
              title="The market gets a vote"
              body={`Where a bookmaker price is available, the margin is stripped out and the result is pooled with ours at a weight of ${BLEND.marketWeight}. The closing line is usually the sharper forecast, and pretending otherwise would be dishonest.`}
            />
            <Step
              n={4}
              title="One distribution, every number"
              body="The 1X2 split, the predicted score, the top five scorelines, over/under 2.5 and both-teams-to-score are all read off the same scoreline matrix, so they can never contradict each other."
            />
            <Step
              n={5}
              title="Graded by replaying the season"
              body="For each finished match the model is refitted on results from before that kickoff and asked to predict it cold. That is what the Track record page reports — accuracy, Brier score, log loss and a calibration curve, against the bookmaker-favourite baseline."
            />
          </div>

          <div className="border-t border-line px-4 py-4 sm:px-5">
            <p className="mb-2.5 text-[11px] uppercase tracking-wide text-faint">Current settings · {MODEL_VERSION}</p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12px] sm:grid-cols-3">
              {[
                ['Time decay / day', FIT_DEFAULTS.decay],
                ['Shrinkage prior', `${FIT_DEFAULTS.prior} matches`],
                ['Elo K-factor', ELO_DEFAULTS.k],
                ['Elo home edge', `${ELO_DEFAULTS.homeAdvantage} pts`],
                ['Elo weight', `${BLEND.eloPerHundred} goals / 100 pts`],
                ['Form weight', `${BLEND.formPerPpg} goals / ppg`],
                ['H2H weight', BLEND.h2hTilt],
                ['Market weight', BLEND.marketWeight],
                ['Training window', '3 seasons'],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex items-baseline justify-between gap-2 border-b border-line py-1">
                  <dt className="text-muted">{label}</dt>
                  <dd className="tabular text-silver">{String(value)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
              These weights were chosen by sweeping them against the walk-forward backtest, not by
              taste. Run <code className="rounded bg-white/[0.06] px-1 py-0.5 text-[11px]">npm run backtest</code> to
              reproduce the figures.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Competitions covered" />
          <ul className="grid gap-x-6 gap-y-1 px-4 py-4 text-[12.5px] sm:grid-cols-2 sm:px-5">
            {LEAGUES.map((config) => (
              <li key={config.id} className="flex items-baseline justify-between gap-3 border-b border-line py-1.5">
                <span className="flex items-center gap-2 text-silver">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: config.accent }} />
                  {config.name}
                </span>
                <span className="text-[11.5px] text-faint">
                  {config.csvDivision ? `history: ${config.csvDivision}` : 'no results history'}
                </span>
              </li>
            ))}
          </ul>
          <p className="px-4 pb-4 text-[11.5px] leading-relaxed text-faint sm:px-5">
            The Champions League has no free historical results feed, so its fixtures are predicted
            using cross-league Elo and each club&rsquo;s domestic attack and defence fit — and it is
            excluded from the published accuracy figures, because we cannot grade it honestly.
          </p>
        </Card>
      </div>
    </div>
  );
}

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] bg-neon/12 text-[11.5px] font-bold text-neon">
        {n}
      </span>
      <div className="min-w-0">
        <p className="text-[12.5px] font-semibold text-chalk">{title}</p>
        <p className="mt-0.5">{body}</p>
      </div>
    </div>
  );
}
