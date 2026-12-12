import { ImageResponse } from 'next/og';
import { isLeagueId, league as leagueConfig } from '@/lib/config/leagues';
import { soft } from '@/lib/providers/http';
import { matchSummary } from '@/lib/providers/espn';
import { contextFor, predictForMatch } from '@/lib/model/engine';
import { callOf, tierOf } from '@/lib/explain';
import { idFromSegment } from '@/lib/seo';
import { teamTones } from '@/components/analysis/tone';
import type { LeagueId } from '@/lib/types';

export const alt = 'Match prediction on MatchMetricz';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 86400;

const pc = (v: number) => `${Math.round(v * 100)}%`;

/** The card a link to a match unfurls into: both crests, the three chances
 *  as one bar in club colours, the likeliest score and the call. */
export default async function Image({ params }: { params: { league: string; id: string } }) {
  const leagueId = (isLeagueId(params.league) ? params.league : 'premier-league') as LeagueId;
  const summary = await soft(
    () => matchSummary(leagueId, idFromSegment(params.id)),
    { match: null, h2h: [], form: {} },
    'og summary',
  );
  const match = summary.match;
  const config = leagueConfig(leagueId);

  if (!match) return fallback(config?.name ?? 'Football');

  const prediction = await soft(
    async () => predictForMatch(await contextFor(leagueId), match, { market: summary.odds }),
    undefined,
    'og prediction',
  );
  const tones = teamTones(match.home, match.away);
  const p = prediction?.probabilities;
  const call = p ? callOf(p) : null;
  const date = new Date(match.kickoff).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const headline =
    !p || !call ? 'Prediction & analysis' : call === 'draw' ? 'A draw' : `${call === 'home' ? match.home.shortName : match.away.shortName} to win`;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#0b100d', color: '#f8f9f8', padding: '48px 60px', position: 'relative', fontFamily: 'sans-serif' }}>
        <div style={{ position: 'absolute', left: -160, top: -200, width: 640, height: 640, borderRadius: 640, background: `radial-gradient(closest-side, ${tones.home}55, transparent)`, display: 'flex' }} />
        <div style={{ position: 'absolute', right: -160, top: -200, width: 640, height: 640, borderRadius: 640, background: `radial-gradient(closest-side, ${tones.away}50, transparent)`, display: 'flex' }} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontWeight: 800, fontStyle: 'italic', fontSize: 30 }}>
            <span>Match</span>
            <span style={{ color: '#1cdf33', marginLeft: -12 }}>Metricz</span>
          </div>
          <div style={{ display: 'flex', color: '#8d9792' }}>
            {config?.name} · {date}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 40 }}>
          <Side name={match.home.name} crest={match.home.crest} />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {match.state === 'post' && match.score ? (
              <div style={{ display: 'flex', fontSize: 96, fontWeight: 800 }}>
                {match.score.home} : {match.score.away}
              </div>
            ) : (
              <div style={{ display: 'flex', fontSize: 64, fontWeight: 800, color: 'rgba(255,255,255,0.4)' }}>VS</div>
            )}
            {prediction && (
              <div style={{ display: 'flex', marginTop: 8, fontSize: 24, color: '#d6dad8' }}>
                Likeliest score {prediction.predictedScore.home}–{prediction.predictedScore.away}
              </div>
            )}
          </div>
          <Side name={match.away.name} crest={match.away.crest} />
        </div>

        {p && (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginBottom: 18 }}>
              <span style={{ fontSize: 46, fontWeight: 800, fontStyle: 'italic', color: '#1cdf33' }}>{headline}</span>
              <span style={{ fontSize: 26, color: '#8d9792' }}>{tierOf(p).label}</span>
            </div>
            <div style={{ display: 'flex', height: 72, gap: 6 }}>
              <Segment value={p.home} color={tones.home} picked={call === 'home'} />
              <Segment value={p.draw} color="#3a403c" ink="#f8f9f8" picked={call === 'draw'} />
              <Segment value={p.away} color={tones.away} picked={call === 'away'} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 24, color: '#d6dad8' }}>
              <span>{match.home.shortName}</span>
              <span>Draw</span>
              <span>{match.away.shortName}</span>
            </div>
          </div>
        )}
      </div>
    ),
    size,
  );
}

function Side({ name, crest }: { name: string; crest?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 340 }}>
      <div style={{ display: 'flex', width: 170, height: 170, borderRadius: 170, background: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}>
        {crest ? (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img src={crest} width={118} height={118} style={{ objectFit: 'contain' }} />
        ) : (
          <div style={{ display: 'flex', fontSize: 64, fontWeight: 800, color: '#0b100d' }}>{name.slice(0, 2).toUpperCase()}</div>
        )}
      </div>
      <div style={{ display: 'flex', marginTop: 20, fontSize: 36, fontWeight: 800, textAlign: 'center' }}>{name}</div>
    </div>
  );
}

function Segment({ value, color, picked, ink = '#06100a' }: { value: number; color: string; picked: boolean; ink?: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: `${Math.max(6, value * 100)}%`,
        background: color,
        borderRadius: 14,
        border: picked ? '4px solid #1cdf33' : '4px solid transparent',
        fontSize: 32,
        fontWeight: 800,
        color: ink,
      }}
    >
      {value >= 0.12 ? pc(value) : ''}
    </div>
  );
}

function fallback(league: string) {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 80, background: '#0b100d', color: '#f8f9f8' }}>
        <div style={{ display: 'flex', fontSize: 80, fontWeight: 800, fontStyle: 'italic' }}>MatchMetricz</div>
        <div style={{ display: 'flex', fontSize: 36, color: '#8d9792', marginTop: 16 }}>{league} prediction & analysis</div>
      </div>
    ),
    size,
  );
}
