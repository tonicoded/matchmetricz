import { describe, expect, it } from 'vitest';
import { graph, idFromSegment, matchPath, matchSegment, slugify } from '../lib/seo';

const team = (name: string) => ({ id: slugify(name), name, shortName: name });

describe('match URLs', () => {
  it('puts the id first and the fixture in words after it', () => {
    const match = { id: '401884704', leagueId: 'bundesliga' as const, home: team('Hamburg SV'), away: team('Schalke 04') };
    expect(matchSegment(match)).toBe('401884704-hamburg-sv-vs-schalke-04');
    expect(matchPath(match)).toBe('/match/bundesliga/401884704-hamburg-sv-vs-schalke-04');
  });

  it('folds accents instead of dropping letters', () => {
    expect(slugify('Atlético Madrid')).toBe('atletico-madrid');
    expect(slugify('Brighton & Hove Albion')).toBe('brighton-and-hove-albion');
  });

  it('recovers the id from a slugged, bare or encoded segment', () => {
    expect(idFromSegment('401884704-hamburg-sv-vs-schalke-04')).toBe('401884704');
    expect(idFromSegment('401884704')).toBe('401884704');
    expect(idFromSegment('401884704-m%C3%A1laga')).toBe('401884704');
  });
});

describe('structured data', () => {
  it('cannot close its own script tag', () => {
    const out = graph({ '@type': 'Thing', name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(JSON.parse(out)['@graph'][0].name).toContain('</script>');
  });
});
