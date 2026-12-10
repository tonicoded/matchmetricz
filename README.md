# MatchMetricz

**Football Intelligence. Powered by Data.**

Win/draw/loss probabilities, predicted scorelines and a plain-language "why" for
every fixture in Europe's top competitions — built entirely on free, keyless
data sources.

```bash
npm install
npm run dev          # http://localhost:3000 — no configuration needed
```

There is no database, no API key and no `.env` required. Every external source
is free and public, and every request goes through our own route handlers, which
cache and throttle on our side so the browser never touches a third party.

---

## What's in it

| Page | What it does |
|---|---|
| `/` | Hero, featured fixture, sharpest reading on the board, strongest call per competition, news, coach preview, then today's live or next fixtures and the table |
| `/scanner` | Every fixture in the next week. Press one and the scanner walks the model's six stages from 0 to 100%, then opens the full breakdown |
| `/matches` | Fixtures and live scores by date and competition, with search |
| `/match/[league]/[id]` | The core page: probabilities, predicted score, top 5 scorelines, O/U 2.5, BTTS, "why this prediction", both starting elevens drawn on a pitch, every bookmaker price beside the model's own, H2H, form, home/away splits |
| `/predictions` | Every upcoming fixture, sortable by confidence or kickoff |
| `/leagues` | Live standings per competition |
| `/news` | Aggregated headlines from ESPN, Google News and publisher feeds |
| `/coach` | AI Coach, as a preview. Written answers, real figures, nothing generated |
| `/premium` | Subscription screen (presentational — payments are not connected) |
| `/about-data` | Every source, what it is used for, and how the model works |

A REST API sits under `/api` so a future iOS or Android client can reuse the
exact same backend:

```
GET /api/leagues
GET /api/matches?league=eredivisie&date=2026-12-13
GET /api/matches?window=7
GET /api/matches/{league}/{id}
GET /api/predictions?window=7&sort=confidence&league=premier-league
GET /api/predictions/{league}/{id}
GET /api/standings?league=la-liga
GET /api/news?league=serie-a&limit=30
```

---

## Data sources

All free, all keyless. Verified end to end by `npm run probe`.

| Source | Used for | Notes |
|---|---|---|
| **ESPN site API** | Fixtures, live scores and clock, red cards, starting elevens with positions and club colours, per-player goals and cards, standings, crests, H2H, form | Unofficial and undocumented. Every response is Zod-checked and each widget degrades on its own. Requires a browser `User-Agent` or it returns 403. Team sheets appear about an hour before kick-off. |
| **ESPN entity API** | Every bookmaker price on a fixture, with each book's own notation and its over/under line | The summary endpoint collapses a fixture down to one book; this is the only free place the rest survive. Typically two books, sometimes one. The feed also carries affiliate bet-slip links for every price — we parse prices and drop the links. |
| **football-data.co.uk** | Training data: 3+ seasons per league with shots, shots on target, corners, cards and closing odds | Static CSVs. This is what the model is fitted on and graded against. `HxG`/`AxG` arrived in 2026/27 and are complete in all six leagues (791 of 791 rows on 2026-12-10); every earlier season is missing them. Parsed and carried, but not yet fed to the model — four months is not enough history to walk an xG fit forward and prove it beats goals. |
| **Google News RSS** | Tops the feed up with publishers nobody else indexes | UK edition on purpose: a US edition returns gridiron for "football". It carries no picture for any item, so it is only ever used to fill the places the feeds below cannot. |
| **Publisher RSS** | The feed itself, one per competition plus six global: BBC Sport (per league), Sky Sports, MARCA, 90min, Football365, FourFourTwo, Football España, Football Italia, Bundesliga, RMC Sport, NU.nl, VoetbalPrimeur | Every feed here was picked for two things: it answers us, and it attaches a picture to each item. Read politely, cached 15 minutes. |
| **ClubElo** | Optional cross-check on team strength | Plain HTTP and frequently unreachable, so the model never depends on it — we compute our own Elo from match history instead. |

> ⚠️ ESPN's API is unofficial and can change shape without notice. Everything it
> returns goes through `lib/providers/espn.ts`, which is the only file that
> knows about it. Swapping it out requires touching no component.

Run the probe before trusting a deploy:

```bash
npm run probe
```

It hits every source once, prints a sample of what came back, and exits
non-zero if anything the app genuinely needs has broken.

### The news feed

Three rules, all of them measured rather than assumed.

**Every headline has a picture.** On 2026-12-10 a league-filtered feed came
back with four pictures in thirty-six headlines for La Liga, and one in
thirty-six for Ligue 1, because those feeds were mostly Google News and Google
News RSS carries no image at all. Each competition now leads with publisher
feeds that do, and Google only fills what is left over. Measured again after:

```
all                 40 items   40 with a picture
premier-league      36 items   36
champions-league    36 items   36
la-liga             36 items   36
serie-a             36 items   35
bundesliga          36 items   36
ligue-1             36 items   36
eredivisie          36 items   36
```

**The picture is the real one, not the thumbnail.** Feeds hand over a crop:
Football365's is 150×150 and 8.7 kB, the file it was cut from is 139 kB. The
large URL is predictable from the small one, so we ask for that instead. Same
for the BBC, whose width sits in the path.

**No publisher owns the page.** Sorting purely by recency gave RMC thirty of
thirty-six Ligue 1 headlines. The feed now interleaves: recency still decides,
but a source that has just filled the row above waits for the next one.

### While a match is live

A score is only worth what it is worth *now*, so the live path is cached on a
different clock from everything else:

| | Lifetime |
|---|---|
| Scoreboard, while anything in the competition is in play | 15s |
| Scoreboard, otherwise | 6h |
| One match's summary — score, clock, cards, team sheets | 20s |
| `/`, `/matches`, `/match/[league]/[id]`, `/api/matches` | 15s |

Two layers used to disagree: the cards on a list were refreshed four times
sooner than the page you reached by clicking one, so opening a live match could
show you an *older* score than the card you came from. They now share a clock.

`components/LiveRefresh.tsx` mounts only when something on the page is actually
in play. It calls `router.refresh()` every 20 seconds while the tab is visible,
and once immediately when you come back to the tab, so a phone left in a pocket
costs nothing and shows the current score the moment you look at it.

---

## The scanner, and the coach

Both are animations in front of work that has already happened, and both say
so on the page.

The prediction is computed on the server and cached long before anyone presses
anything, so a progress bar wired to a real fetch would finish in 40ms on a
warm cache and sit at nine seconds on a cold one. That is the one thing a
progress bar must never do. So the stages are named after the stages the model
genuinely runs, in the order it runs them, weighted by how long each takes
cold, and the page it opens is the real output. `components/ramp.ts` holds the
curve; both surfaces use it.

The coach is a preview. Nothing calls a model. It replays written answers at
typing speed, and every number inside them is read off the real prediction for
the fixture you picked, so the demo cannot contradict the model sitting beside
it. The input says free typing is not wired up, because a chat box that
invents football facts and does not admit it is the worst thing this could
ship.

### Two things the mock-up asked for that are not here

The layout this follows had a **"+78% prediction accuracy"** tile. That is not
a number this app has. The measured figure is 52.5% against the closing
market's 53.5%, and a win rate on a dashboard reads as a promise. The card
keeps its place and reports something real instead: the biggest gap between us
and the bookmakers, or when nothing on the board is priced yet, the model's
own sharpest call.

It also had an **account avatar and a light/dark switch**. There are no
accounts for an avatar to belong to and there is no light theme to switch to.
A control that does nothing is worse than no control. The bell stayed, because
it could be made to mean something: the badge is the number of matches in
progress right now.

---

## The model

Explainable by construction. Every number on a match page is read off **one**
scoreline distribution, so they can never contradict each other.

**1 · Goals model** — Dixon-Coles per league. Each club gets an attack and a
defence strength; the league gets a home advantage; `rho` corrects the fact
that 0-0 and 1-1 happen more often than independent Poisson expects. Fitted by
weighted multiplicative scaling (the exact coordinate-wise MLE step for a
log-link Poisson model), so a cold fit takes about a second — no training job.
Older matches count less, and thin-sample clubs are pulled towards the league
average.

**2 · Context** — Elo strength, recent form, home/away record, head to head,
rest days and table position each shift the expected-goals gap between the two
sides. H2H is deliberately small: squads turn over and ten meetings is a tiny
sample.

**3 · Market** — where a bookmaker price exists, the margin is stripped and the
result is pooled with ours in log-odds space.

**4 · Explanation** — each factor's weight is measured by **ablation**: the
model is recomputed with that one input removed and the difference is reported.
The bars in "Why this prediction" are real contributions, not labels.

**5 · In play** — once a match kicks off, `lib/model/inplay.ts` conditions on
the score and the clock. Nothing is refitted: the goals still to come are
Poisson at the same rates over the minutes that are left, and the final score
is the current score plus that. The Dixon-Coles low-score correction is
deliberately *not* applied in play, because it was fitted on whole matches.

A dismissal is priced in from our own data: over 1,047 one-sided red cards in
the training set, a side reduced to ten scores **0.70x** and concedes
**1.30x** as often (`npm run probe:reds`). That is a whole-match average, so
it mixes the card's effect with the fact that a struggling side is likelier to
be sent off; we apply it only to the remaining minutes, which is the
conservative reading.

There is no backtest figure for this and there should not be. A model told it
is 2-0 up with ten minutes left is not being clever, it is being told the
answer. `npm run demo:live` walks a real fixture through a match so the
arithmetic can be read:

```
state                   home    draw    away   left  exp. final
15', 0-0                36.0%   28.2%   35.8%    79  1.16-1.16
15', 1-0                64.2%   21.0%   14.8%    79  2.16-1.16
45', 0-1                 9.3%   21.9%   68.8%    49  0.72-1.72
70', 1-1                22.2%   55.8%   22.1%    24  1.35-1.35
70', 1-1, home red      14.7%   55.2%   30.1%    24  1.25-1.46
90', 2-1                94.6%    5.2%    0.2%     4  2.06-1.06
```

The pre-match probabilities are kept alongside and are what the backtest
grades — scoring a forecast that had already seen the score would be
meaningless.

### What was measured and left out

Two honest negatives, both re-runnable:

| Idea | Verdict |
|---|---|
| Fit strengths on **shots on target** instead of goals (`npm run sweep:shots`) | **No effect.** Walked forward over three windows (n = 4,751 / 6,603 / 3,936), every weight lands within ±0.2pp accuracy and ±0.001 log loss — inside the ~0.7pp standard error. Goals are noisy per match, but a two-and-a-half-year half-life already supplies enough of them. |
| Weight the **market** more heavily (`npm run sweep:market`) | **Improves the number, by deleting the model.** Accuracy climbs monotonically to 53.65% at weight 1.0 — which is exactly the closing-odds baseline, because at 1.0 the prediction *is* the bookmaker's. The backtest also uses *closing* odds, which are sharper than the price ESPN gives us hours ahead, so that gain is not available at prediction time anyway. |

**Starting elevens** are fetched and shown but do not move the probability.
Pricing an absence needs a history of who started which match to test against,
and no free source carries one far enough back. The panel says so rather than
inventing a coefficient.

### Honest accuracy

```bash
npm run backtest -- --seasons 4 --from 2025-09-01
```

Walk-forward: for every finished match the model is refitted on results that
completed *before* that kickoff, then asked to predict it cold. Nothing from
the future ever reaches a forecast.

Most recent full run — 2,688 matches, six leagues:

| | MatchMetricz | Bookmaker favourite |
|---|---|---|
| 1X2 correct | **52.5 %** | 53.5 % |
| Brier score | 0.5849 | 0.5825 |
| Log loss | 0.9824 | — |
| Always pick the home side | 43.5 % | |

The closing market is the sharper forecaster. A public model cannot see team
news or money flow. What it offers instead is a stated reason for every number.

These figures are not shown in the app. A win rate over a few thousand matches
is a number people read as a promise, and this one is a point estimate with a
standard error of about 0.7pp — so it lives here, where it can be re-run, and
not on a page. `npm run backtest` recomputes it from scratch; nothing in this
table is typed in by hand.

### Tuning

```bash
npx tsx scripts/tune.ts --from 2025-09-01
```

Sweeps the decay, shrinkage, Elo and blend weights against the backtest and
prints the best. The winning values live in `lib/model/blend.ts`,
`lib/model/dixon-coles.ts` and `lib/model/elo.ts`.

---

## Adding a league

One file. Add a row to `LEAGUES` in `lib/config/leagues.ts`:

```ts
{
  id: 'primeira-liga',
  name: 'Primeira Liga',
  shortName: 'Primeira Liga',
  country: 'Portugal',
  espn: 'por.1',               // ESPN slug
  csvDivision: 'P1',           // football-data.co.uk code, or null
  newsQuery: 'Primeira Liga football',
  teams: 18,
  accent: '#16A34A',
}
```

Then add the `LeagueId` to the union in `lib/types.ts` and run `npm run probe`.
Nothing else in the app hardcodes a league.

If a competition has no CSV history (`csvDivision: null`, as with the Champions
League), the model falls back to cross-league Elo plus each club's domestic
attack/defence fit, and that competition is excluded when the model is scored
offline — we cannot grade it honestly.

---

## Testing

```bash
npm test             # 59 tests
OFFLINE=1 npm test   # skips the live source checks
```

`tests/names-coverage.test.ts` talks to the live sources on purpose: it checks
every club in every league reconciles between ESPN and football-data.co.uk. A
club falling through the alias table is modelled as an average team without
anything failing loudly, so this test is the guard against that.

---

## Deploying

GitHub → Vercel, with nothing to configure: no environment variables, no cron
job, no dashboard settings. Every source is free and keyless.

```bash
git push                       # then import the repo at vercel.com/new
```

Verified from a clean clone — `npm ci && npm run build && npx next start` —
every route answers 200. The build prerenders the static pages, which fills
Next's fetch cache, and that cache ships with the deployment.

There used to be a daily cron here that pre-warmed the model fits. It was
removed once the thing it was avoiding got measured: fitting all seven leagues
from a standing start, no cache of any kind, is about 500ms, and the track
record another second. The README claimed ten. What the cron warmed also
expired within hours of running, and a free plan may only run one daily — so
it was paying for an open endpoint to save a visitor two seconds, once.

```
7 league fits    485 ms     746 to 4,906 matches each
track record    1496 ms     790 graded
fixtures, 7d     526 ms     64 matches
```

Caching strategy, all on the free tier:

| Data | Fresh for |
|---|---|
| Live scoreboard | 45 s |
| Fixtures, standings | 5–60 min |
| News | 15 min |
| Model fits, Elo, track record | 24 h |
| Historical CSVs (finished seasons) | 7 days |

---

## Payments

The `/premium` page is the real subscription flow with the payment provider
left unplugged. `/api/billing/checkout` answers `503 BILLING_NOT_CONNECTED`;
**no card field exists anywhere in this app and nothing can be charged.**

To connect it, set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_MONTHLY` and
`STRIPE_PRICE_YEARLY`, then implement the session creation in
`app/api/billing/checkout/route.ts`. The catalogue, the status endpoint and the
UI already have the right shapes.

A subscription would never change a prediction — paywalling the numbers would
make the published track record meaningless.

---

## What this is, and what it is not

MatchMetricz is a statistics site: it models football results and publishes how
well it does. A probability is not a prediction of what will happen — it is how
often an outcome lands over many matches — and the track record measures
whether ours hold up. The model is beaten by the closing market more often than
it beats it, which the track record also says.

Bookmaker prices appear because they are the sharpest public forecast there is,
and the point of the comparison is to show where the model disagrees with it.
What does not appear: the name of the firm behind any price, and the bet-slip
link the feed attaches to every one of them. Books are numbered by margin. That
keeps the page a readout rather than a shop window.

---

## Project layout

```
app/
  (app)/              pages, inside the sidebar + tab-bar shell
  api/                our REST surface
lib/
  config/leagues.ts   the only place a league is defined
  providers/          one adapter per source, behind our own types
    espn.ts           fixtures, scores, standings, odds, H2H, news
    history.ts        football-data.co.uk CSVs (training data)
    news.ts           RSS aggregation and de-duplication
    clubelo.ts        optional Elo cross-check
    names.ts          team identity across sources
    http.ts           the single door: cache, throttle, timeout, fail-soft
  model/
    poisson.ts        scoreline mathematics
    dixon-coles.ts    the fitter
    elo.ts            our own ratings, computed from history
    inplay.ts         conditioning on the score and the clock
    features.ts       form, H2H, venue splits, rest, table — all `before` a date
    blend.ts          combination + ablation-measured explanations
    engine.ts         the one place a prediction is produced
    backtest.ts       walk-forward evaluation
  pitch.ts            team sheet -> coordinates, and kit colours
components/           presentational only; no data fetching
  ramp.ts             the 0 -> 100% curve the scanner and coach share
  ScanOverlay.tsx     the scan itself: named stages over work already done
  Coach.tsx           the coach's script and typewriter
  CoachConsole.tsx    the same, full page, with a fixture picker
scripts/
  probe-sources.ts    health check for every source
  backtest.ts         printed metrics per league
  tune.ts             weight sweep
  sweep-shots.ts      shots-on-target experiment (negative result)
  sweep-market.ts     market-weight experiment (negative result)
  probe-reds.ts       where the red-card multipliers come from
  demo-live.ts        walks a fixture through the in-play model
```
