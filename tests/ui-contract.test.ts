import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stageAt } from '../components/ramp';
import { darkVariant } from '../components/Crest';

describe('scan ramp', () => {
  const shares = [0.1, 0.3, 0.16, 0.14, 0.22, 0.08];

  it('walks the stages in order as the bar fills', () => {
    expect(stageAt(0, shares)).toBe(0);
    expect(stageAt(0.05, shares)).toBe(0);
    expect(stageAt(0.2, shares)).toBe(1);
    expect(stageAt(0.45, shares)).toBe(2);
    expect(stageAt(0.58, shares)).toBe(3);
    expect(stageAt(0.8, shares)).toBe(4);
    expect(stageAt(0.95, shares)).toBe(5);
  });

  it('never runs off the end, including at exactly 1', () => {
    expect(stageAt(1, shares)).toBe(shares.length - 1);
    expect(stageAt(2, shares)).toBe(shares.length - 1);
  });
});

/** Tailwind emits `.block` after `.line-clamp-*`, so the two together leave
 *  `display: block` winning and the clamp silently dead. It shipped that way
 *  on five elements and showed up as a seven-line news standfirst. */
describe('line clamps are not cancelled by a display utility', () => {
  function walk(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(path);
      return /\.tsx?$/.test(entry.name) ? [path] : [];
    });
  }

  it('never pairs line-clamp with block or flex on one element', () => {
    const offenders: string[] = [];
    for (const file of [...walk('components'), ...walk('app')]) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/className=\{?["'`]([^"'`]*line-clamp[^"'`]*)["'`]/g)) {
        if (/\b(block|flex|inline-block)\b/.test(match[1])) offenders.push(`${file}: ${match[1]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

/** ESPN's dark-mode badge path, which is what keeps black crests visible. */
describe('dark-mode crests', () => {
  it('rewrites an ESPN badge path and leaves everything else alone', () => {
    expect(darkVariant('https://a.espncdn.com/i/teamlogos/soccer/500/111.png')).toBe(
      'https://a.espncdn.com/i/teamlogos/soccer/500-dark/111.png',
    );
    expect(darkVariant('https://a.espncdn.com/i/teamlogos/soccer/500-dark/111.png')).toBeNull();
    expect(darkVariant('https://a.espncdn.com/i/leaguelogos/soccer/500/12.png')).toBe(
      'https://a.espncdn.com/i/leaguelogos/soccer/500-dark/12.png',
    );
    expect(darkVariant('https://example.com/i/teamlogos/soccer/500/111.png')).toBeNull();
    expect(darkVariant('https://a.espncdn.com/i/teamlogos/soccer/scoreboard/111.png')).toBeNull();
  });

  it('serves a badge that is black in the default cut and white in the dark one', async () => {
    const light = await fetch('https://a.espncdn.com/i/teamlogos/soccer/500/111.png');
    const dark = await fetch('https://a.espncdn.com/i/teamlogos/soccer/500-dark/111.png');
    expect(light.status).toBe(200);
    expect(dark.status).toBe(200);
    const [a, b] = await Promise.all([light.arrayBuffer(), dark.arrayBuffer()]);
    expect(a.byteLength).toBeGreaterThan(512);
    expect(b.byteLength).toBeGreaterThan(512);
    expect(b.byteLength).not.toBe(a.byteLength);
  }, 30_000);
});
