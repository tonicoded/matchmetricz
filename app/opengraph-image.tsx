import { ImageResponse } from 'next/og';

export const alt = 'MatchMetricz · Football predictions, explained';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** The site's default share card. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 90px', background: '#0b100d', color: '#f8f9f8', position: 'relative' }}>
        <div style={{ position: 'absolute', right: -200, top: -200, width: 760, height: 760, borderRadius: 760, background: 'radial-gradient(closest-side, rgba(28,223,51,0.35), transparent)', display: 'flex' }} />
        <div style={{ display: 'flex', fontSize: 30, fontWeight: 700, color: '#8d9792', letterSpacing: 4 }}>MATCHMETRICZ</div>
        <div style={{ display: 'flex', fontSize: 104, fontWeight: 800, fontStyle: 'italic', marginTop: 18, lineHeight: 1 }}>Know who wins.</div>
        <div style={{ display: 'flex', fontSize: 104, fontWeight: 800, fontStyle: 'italic', color: '#1cdf33', lineHeight: 1.05 }}>And why.</div>
        <div style={{ display: 'flex', fontSize: 32, color: '#d6dad8', marginTop: 34, maxWidth: 900 }}>
          Football predictions for Europe’s top leagues, with the reasoning behind every number.
        </div>
      </div>
    ),
    size,
  );
}
