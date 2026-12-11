import { LEAGUES } from '@/lib/config/leagues';
import { absolute, leaguePath } from '@/lib/seo';

export const revalidate = 86400;

/** llms.txt: a plain-text map of the site for AI assistants and answer
 *  engines, so they can cite the right page rather than guess at one. */
export function GET() {
  const body = `# MatchMetricz

> Explainable football predictions for Europe's top competitions. Every fixture gets win, draw and loss probabilities, the likeliest exact scores, over/under 2.5 goals and both-teams-to-score chances, and a step-by-step breakdown of which inputs moved the number and by how much.

The model is a time-weighted Dixon-Coles goals model fitted on five seasons of league results, adjusted by Elo ratings, recent form, home and away records, head to head, rest days and table position, and blended with margin-free bookmaker prices. All data comes from free, public sources. These are probabilities, not certainties.

## Main pages

- [Football predictions](${absolute('/predictions')}): every upcoming fixture with its probabilities, sortable by confidence
- [Fixtures and live scores](${absolute('/matches')}): fixtures and results by date and competition
- [Title race and relegation odds](${absolute('/title-race')}): title, top-four and relegation chances for every club from 10,000 simulated seasons
- [Value finder](${absolute('/value')}): fixtures where the model and the bookmakers disagree most, with fair prices
- [Competitions](${absolute('/leagues')}): predictions, title odds, expected goals (xG) table and standings per competition
- [How the model works](${absolute('/about-data')}): every data source and modelling step

## Competitions

${LEAGUES.map((l) => `- [${l.name} predictions](${absolute(leaguePath(l.id))}): ${l.country}`).join('\n')}

## Match pages

Each fixture has its own page at ${absolute('/match/{competition}/{id}-{home}-vs-{away}')} with the verdict in plain English, the probability waterfall, a scoreline heatmap, model-versus-market comparison, a bet builder that combines outcomes from the score distribution, expected goals (xG) form, Premier League injuries and suspensions, team comparison, head to head and line-ups.

## Optional

- [Sitemap](${absolute('/sitemap.xml')})
- [JSON API](${absolute('/api/predictions')}): upcoming predictions as JSON
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
