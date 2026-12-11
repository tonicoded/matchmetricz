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
| `/match/[league]/[id]` | The core page: probabilities, predicted score, top 5 scorelines, O/U 2.5, BTTS, "why this prediction", both starting elevens drawn on a pitch, every bookmaker price beside the model's own, a bet builder that combines outcomes straight off the score grid, both sides' xG for and against with points against expected points, Premier League injuries and suspensions, H2H, form, home/away splits. Once a match starts: a match centre with win probability minute by minute, an xG race, momentum, a shot map, timeline, team stats and "deserved result?" |
| `/team/[slug]` | Every club in the nine domestic leagues: next match and prediction, fixture difficulty, title/top-N/relegation chances, finishing-position spread, xG trend, Premier League injuries, FAQ |
| `/predictions` | Every upcoming fixture, sortable by confidence or kickoff |
| `/value` | Value finder: every priced outcome where the goals model on its own disagrees with the margin-free market, with the quoted price, the fair price and the model's expected return at that price. Framed as disagreements, never tips |
| `/title-race` | Season simulator for the nine domestic leagues: title, top-N and bottom-N chances from 10,000 simulated seasons |
| `/leagues/[league]` | Fixtures, the title race with every club's finishing-position spread, the xG table (points against expected points), standings, FAQ |
| `/leagues` | Hub of competitions |
| `/news` | Aggregated headlines from ESPN, Google News and publisher feeds |
| `/coach` | AI Coach, as a preview. Written answers, real figures, nothing generated |
| `/terms`, `/privacy` | Terms of Service (including third-party data attribution) and Privacy Policy. Data sources are not shown elsewhere in the UI; `/about-data` redirects to `/terms` |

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
| **football-data.co.uk** | Training data: five seasons per league with shots, shots on target, corners, cards and bookmaker prices | Static CSVs. This is what the model is fitted on and graded against. The plain odds columns are the opening price and the `C`-prefixed twins are the close; we read the opening ones, because hours before kick-off that is the kind of price we could really have seen. Closing is sharper every time (Avg 0.5704 against 0.5720 Brier over 6,174 matches) and the two differ by more than two points in 48% of fixtures. `HxG`/`AxG` arrived in 2026/27 and are complete in all six leagues (791 of 791 rows on 2026-12-10); every earlier season is missing them. Parsed and carried, but not yet fed to the model — four months is not enough history to walk an xG fit forward and prove it beats goals. |
| **Google News RSS** | Tops the feed up with publishers nobody else indexes | UK edition on purpose: a US edition returns gridiron for "football". It carries no picture for any item, so it is only ever used to fill the places the feeds below cannot. |
| **Publisher RSS** | The feed itself, one per competition plus six global: BBC Sport (per league), Sky Sports, MARCA, 90min, Football365, FourFourTwo, Football España, Football Italia, Bundesliga, RMC Sport, NU.nl, VoetbalPrimeur | Every feed here was picked for two things: it answers us, and it attaches a picture to each item. Read politely, cached 15 minutes. |
| **Fantasy Premier League** | Injured, doubtful and suspended players with a chance of playing and a news line, plus each player's season minutes and xG + xA | `bootstrap-static`, keyless, about 1.8 MB, cached 30 minutes. Premier League only. Shown on the match page for context; not a model input, because there is no history of these flags to grade an adjustment against. |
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

## Season simulator, xG and the bet builder

**Season simulator** (`lib/model/simulate.ts`). The table and the remaining
fixtures both come from the current season's CSV, so a match can never count
as played and still to come: every home-and-away pairing not yet in the file
is a fixture left. Each gets the same prediction a match page would show, minus
the market (nobody prices April yet), and 10,000 seasons are drawn from each
fixture's full score grid so goal difference breaks ties properly. Seeded, so a
cached run and a fresh one agree. About 0.3s for a 20-team league, cached 6h.
Zones are plain positions (`zones` in `lib/config/leagues.ts`), deliberately not
named after the European places they lead to.

**xG** (`lib/model/xg.ts`). One season of HxG/AxG is still too little to fit
on, so xG describes rather than predicts: an xG table ordered by expected
points (each match replayed from its two xG figures as Poisson rates) and, on
the match page, each side's last eight matches of chances created and
conceded.

**Bet builder** (`lib/model/builder.ts`). A combination is the summed
probability of every scoreline that satisfies all its parts, so correlated
parts ("win" and "over 2.5") are handled exactly rather than multiplied. The
grid is first scaled region by region so its home/draw/away equal the
published, market-blended numbers. The page also shows what naive
multiplication would have said, so the reader can see the correlation.

**Value finder** (`lib/value.ts`). Model-only probability is the market's plus
the stored edge. Value is `model × price − 1`. Gaps of 12 points or more carry
a note that the market usually knows something the model does not.

## European competitions on one scale

A domestic fit rates each club against its own league, so on its own it
cannot tell whether the Eredivisie champions beat a mid-table LaLiga side.
`lib/model/europe.ts` keeps every modelled club's domestic attack and defence
and estimates, from four seasons of European results (Champions League,
Europa League, Conference League and all their qualifiers, from ESPN):
one strength offset per league, one rating for each club from a league we do
not model, and the scoring level and home advantage of European football.
The Champions League, Europa League and Conference League all predict on that
scale. Domestic Elo and the league-position nudge are switched off there:
both are measured within one league and mean nothing between two.

Walk-forward on 1,695 European games since July 2025 (`npm run eval:europe`):

| | log loss | Brier | accuracy |
|---|---|---|---|
| Base rates | 1.045 | 0.630 | 48.4% |
| Pooled domestic fit (before) | 1.034 | 0.620 | 50.1% |
| European scale | 0.954 | 0.564 | 57.0% |

Finished seasons are stored in `data/europe-results.json`, so a cold start
fetches only the current season. Rebuild it each summer with
`npm run snapshot:europe -- --seasons 4`.

## Match centre and the shot xG model

`lib/providers/espn-centre.ts` reads the match summary ESPN already serves:
every shot from the commentary with its pitch coordinates (0-100, attacking
towards x = 100), key events, corners and the box score. `lib/model/shotxg.ts`
gives each shot an expected-goals value from a logistic regression on
distance, goal-mouth angle, header, fast break, corner, set piece and direct
free kick; penalties take a fixed rate. Refit it with:

```bash
npm run fit:xg -- --from 2026-08-01 --cache /tmp/espn-summaries
```

and paste the printed `XG_MODEL` block into `lib/model/shotxg.ts`. The current
fit uses 18,191 shots, scoring a held-out log loss of 0.2747 against 0.3254 for the
base rate. `lib/model/matchflow.ts` turns the shots and events into the xG
race, momentum, the in-play win probability (the same in-play model as the
live badge, anchored to the pre-match prediction) and the "deserved result"
read, which replays every chance as an independent coin flip. None of this
feeds a prediction.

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
a number this app has. The measured figure is 52.8% against the
market's 53.3%, and a win rate on a dashboard reads as a promise. The card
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

Everything below was run against the walk-forward backtest on **two disjoint
windows** — one to choose on (2024-09 to 2025-07), one to confirm on (2025-09
onwards), roughly 1,900 matches each. The standard error on accuracy at that
size is ±1.15pp, which is larger than most of the effects people expect to
find, and is why a single-window result is not evidence. `npm run experiment`
re-runs the sweeps; `npm run ablate` re-runs the teardown.

**The one thing that worked.** Fitting on **five seasons instead of three**.
With the bookmaker blended out: 0.6008 Brier on three seasons, 0.5951 on four,
0.5932 on five, and no further gain at six or eight. On the confirm window
accuracy goes 50.5% → 51.4%. With the market pooled back in at its real weight
the same step is worth 0.0026 Brier and holds on both windows. It costs 51ms
of extra fitting across all six leagues. This is now the default.

**The negatives, all re-runnable:**

| Idea | Verdict |
|---|---|
| Give each club **its own home advantage** instead of one per competition | **Overfits.** Shrunk towards the league figure it is worth −0.0003 Brier on the choosing window and *+0.0009* on the confirm window, and the damage grows as the shrinkage is relaxed. Seventeen home matches a season is not enough to learn a ground from. |
| Forget the **previous season** faster (a decay penalty per summer break) | **Worse at every setting.** +0.0003 Brier at a 0.92 multiplier rising to +0.0052 at 0.45, on both windows. The fit wants long memory, which is the same thing the five-season result says. |
| A final **calibration step** (one temperature on the pooled probabilities) | **Nothing to correct.** The optimum sits at 1.00 on both windows; 0.92 and 1.15 are each about 0.0007 worse. The probabilities were already calibrated. |
| Fit strengths on **shots on target** instead of goals (`npm run sweep:shots`) | **No effect.** Three windows, every weight within ±0.2pp accuracy and ±0.001 log loss. |
| Average **several bookmakers** instead of taking one price | **Worse than the best single book.** On 3,292 matches where four books all priced the fixture: Pinnacle 0.5645, Bet365 0.5649, a four-book consensus 0.5652. The books are too correlated for averaging to add anything, and it drags the sharp one towards the soft ones. |
| Lighter **regularisation** (prior 26 → 16) or **gentler decay** (0.0008 → 0.0004) | **Real on three seasons, gone on five.** Both were proxies for "read more data", and once the fit has five seasons neither moves the confirm window by more than 0.0002. Left alone. |

**Weighting the market more heavily** raises the score, and keeps raising it
monotonically all the way to a weight of 1, where the prediction simply *is*
the bookmaker's number. That is not a bug in the sweep; it is the honest
finding that this model does not beat the market.

It now sits at **0.75**, raised from 0.55. The grid, both windows, Brier
against 0.55:

| weight | choose 24/25 | confirm 25/26 |
|---|---|---|
| 0 (no market) | +0.0122 | +0.0070 |
| 0.55 | — | — |
| 0.65 | −0.0016 | −0.0008 |
| **0.75** | **−0.0031** | **−0.0013** |
| 1 (the bookmaker) | −0.0059 | −0.0021 |

0.75 takes more than half of everything on offer on both windows and still
leaves the fit a quarter of the log-odds. Where exactly to stop above that is
a product judgement rather than a measurement: at 1 there is no model left to
show a reason for, and a fixture that nobody has priced yet — normal a week
out — would have nothing behind it at all. Unpriced fixtures are unaffected
either way; those are pure fit.

**The six nudges** — Elo, form, head-to-head, venue split, rest and table
position — are worth 0.0005 Brier together at the weight the market now
carries, and 0.0052 with the market blended out. So they do hold real
information; it is just information the bookmaker has already priced.
Individually, on 2,689 matches:

| nudge | Δ Brier if removed, market in | market out |
|---|---|---|
| Elo | +0.0002 | +0.0014 |
| Head-to-head | +0.0001 | +0.0005 |
| Recent form | −0.0000 | +0.0003 |
| Table position | −0.0000 | +0.0002 |
| Home/away split | 0.0000 | −0.0000 |
| Days of rest | −0.0000 | −0.0000 |

A positive delta means removing it made the forecast worse, so positive is
the one that earns its place. Elo is the only one that earns it clearly. The
last two measure exactly nothing at either weight, which is worth saying out
loud: they stay on the match page because "three days' rest against one" is
a true thing to tell a reader, not because they move the number.

**Starting elevens** are fetched and shown but do not move the probability.
Pricing an absence needs a history of who started which match to test against,
and no free source carries one far enough back. ESPN publishes an injuries
endpoint, but for football it answers with an empty list for every club in
every competition we read.

### Honest accuracy

```bash
npm run backtest -- --from 2025-09-01
```

Walk-forward: for every finished match the model is refitted on results that
completed *before* that kickoff, then asked to predict it cold. Nothing from
the future ever reaches a forecast.

Most recent full run — 2,689 matches, six leagues, five seasons of history:

| | MatchMetricz | Bookmaker favourite |
|---|---|---|
| 1X2 correct | **52.8 %** | 53.5 % |
| Brier score | 0.5831 | 0.5825 |
| Log loss | 0.9796 | — |
| Always pick the home side | 43.4 % | |

Six tenths of a thousandth of Brier separates the two now. The accuracy gap
is 0.7pp against a standard error of about 1.0pp, so on this sample the right
reading is that the model and the opening price are level, not that either
beats the other.

The comparison is against the **opening** price, not the close. That is the
harder-to-flatter choice of the two available and the only honest one: the
closing line carries hours of information we do not have when the prediction
is published.

The market is the sharper forecaster. A public model cannot see team
news or money flow. What it offers instead is a stated reason for every number.

These figures are not shown in the app. A win rate over a few thousand matches
is a number people read as a promise, and this one is a point estimate with a
standard error of about 1.0pp — so it lives here, where it can be re-run, and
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

## Search engines

Everything a crawler reads lives in `lib/seo.ts` and a handful of route files.

| | What it does |
|---|---|
| `/sitemap.xml` | Every page, every competition page and every fixture from seven days back to fourteen ahead. Rebuilt hourly. |
| `/robots.txt` | Everything crawlable except the JSON API. `/_next/` stays open: Google needs the scripts to render. |
| `/llms.txt` | A plain-text map of the site for AI assistants and answer engines. |
| `/leagues/{id}` | One landing page per competition: predictions, table and a FAQ answered from live data. `/leagues?league=…` redirects here with a 308. |
| `/match/{league}/{id}-{home}-vs-{away}` | Readable match URLs. The id leads, so bare-id links still resolve and point their canonical at the slugged one. |
| Structured data | Organization and WebSite (with search) on every page; SportsEvent and BreadcrumbList per match; ItemList and FAQPage per competition. |
| Share cards | A generated 1200×630 image per match, with crests, chances and the call. |
| `/api/indexnow` | Pushes the sitemap to IndexNow (Bing, Yandex, Seznam, Naver). Runs daily via the cron in `vercel.json`. |

After deploying:

1. Add the site to **Google Search Console**, put the HTML-tag token in
   `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, redeploy, verify, then submit
   `https://<domain>/sitemap.xml`.
2. Do the same in **Bing Webmaster Tools** with `NEXT_PUBLIC_BING_SITE_VERIFICATION`.
3. Set `CRON_SECRET` in Vercel so only the cron can call `/api/indexnow`.
4. Canonical URLs use `https://www.matchmetricz.com`, because the bare domain redirects there. On another domain, set `NEXT_PUBLIC_SITE_URL`.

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
| Model fits, Elo | 24 h |
| Historical CSVs (finished seasons) | 7 days |

---

## No paywall

Everything in the app is free, and there is no account, no subscription
screen, and no payment code in the repository. The subscription flow that used
to sit behind `/premium` has been taken out rather than left dark: a disabled
checkout is still a promise, and this is not the moment to make one.

A subscription would never have changed a prediction. Paywalling the numbers
makes the published track record meaningless.

---

## What this is, and what it is not

MatchMetricz is a statistics site: it models football results and publishes how
well it does. A probability is not a prediction of what will happen — it is how
often an outcome lands over many matches — and the track record measures
whether ours hold up. The model is beaten by the market more often than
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
  ablate.ts           what each input is worth, one removed at a time
  experiment.ts       structural sweeps, scored on two disjoint windows
  sweep-shots.ts      shots-on-target experiment (negative result)
  sweep-market.ts     market-weight experiment (negative result)
  probe-reds.ts       where the red-card multipliers come from
  demo-live.ts        walks a fixture through the in-play model
```
