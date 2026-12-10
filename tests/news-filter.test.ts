import { describe, expect, it } from 'vitest';
import {
  balance,
  dedupe,
  mentionsForTest,
  unreadableHere,
  upgradeImage,
} from '../lib/providers/news';
import type { NewsItem } from '../lib/types';

function item(partial: Partial<NewsItem> & { title: string; url: string }): NewsItem {
  return {
    id: partial.url,
    title: partial.title,
    url: partial.url,
    source: partial.source ?? 'Test',
    publishedAt: partial.publishedAt ?? '2026-12-09T10:00:00.000Z',
    image: partial.image,
    leagueId: partial.leagueId,
  } as NewsItem;
}

/** Each of these actually reached the live dashboard. Several of the feeds we
 *  read are a publisher's whole sports desk, not a football desk, so the
 *  filter is load-bearing rather than belt-and-braces. */
describe('news filtering', () => {
  const keep = [
    item({
      title: 'Barry pens open letter on how football coaches can drive social change',
      url: 'https://www.bbc.co.uk/sport/football/articles/cvglrpp83exlo?at_medium=RSS',
    }),
    item({
      title: 'Alessia Russo receives MBE alongside Lionesses',
      url: 'https://www.bbc.co.uk/news/articles/c60742y4ye4ro?at_medium=RSS',
    }),
    item({
      title: 'Arjen Robben opgenomen in Hall of Fame van Bayern',
      url: 'https://www.nu.nl/voetbal/6419329/arjen-robben-opgenomen-in-hall-of-fame.html',
    }),
    item({
      title: 'Champions League live updates: Arsenal vs. Real Madrid',
      url: 'https://www.espn.com/soccer/story/_/id/50715787/champions-league-live-updates',
    }),
  ];

  const drop = [
    // A broadcaster trail in a sports feed.
    item({
      title: 'First look: A fairy-tale comedy about a troll, a ghost and a witch',
      url: 'https://www.bbc.co.uk/iplayer/episodes/m0033nbk/watch/p0prz4yh?at_campaign=BBC_Trailer',
    }),
    // Boxing, with no sport word anywhere in the headline — only the path
    // and the slug give it away.
    item({
      title: "Lewis vs Bruno! Calzaghe's stunning round! Cardiff's memorable fight nights",
      url: 'https://www.skysports.com/watch/video/13593125/lennox-lewis-vs-frank-bruno',
    }),
    // NU.nl files every non-football sport under one section.
    item({
      title: 'Premier League darts wordt volgend jaar uitgebreid naar tien spelers',
      url: 'https://www.nu.nl/sport-overig/6419303/premier-league-darts-uitgebreid.html',
    }),
    item({
      title: 'Hamilton in de clinch met Musk na betoog over hongersnood',
      url: 'https://www.nu.nl/formule-1/6419275/hamilton-in-de-clinch-met-musk.html',
    }),
    item({
      title: 'Chiefs quarterback ruled out for the season',
      url: 'https://www.example.com/story/chiefs-quarterback-out',
    }),
  ];

  it('keeps football and drops everything else', () => {
    const out = dedupe([...keep, ...drop]);
    expect(out.map((i) => i.title).sort()).toEqual(keep.map((i) => i.title).sort());
  });

  it('merges duplicate headlines, preferring the copy with an image', () => {
    const withImage = item({
      title: 'Penalty threshold much lower this term - McInnes',
      url: 'https://www.bbc.co.uk/sport/football/articles/a',
      image: 'https://img.example/a.jpg',
    });
    const withoutImage = item({
      title: 'Penalty threshold much lower this term — McInnes!',
      url: 'https://www.bbc.co.uk/sport/football/articles/b',
      publishedAt: '2026-12-09T11:00:00.000Z',
    });
    const out = dedupe([withImage, withoutImage]);
    expect(out).toHaveLength(1);
    expect(out[0].image).toBe('https://img.example/a.jpg');
  });
});

/** Every rule here was derived from a URL that actually arrived in the feed,
 *  and the large variant was fetched once to confirm it exists. */
describe('asking the CDN for the picture rather than the thumbnail', () => {
  it('drops a WordPress crop suffix', () => {
    expect(
      upgradeImage('https://cdn.example.com/uploads/2026/11/F365-Man-City-badge-1-150x150.jpg'),
    ).toBe('https://cdn.example.com/uploads/2026/11/F365-Man-City-badge-1.jpg');
  });

  it('leaves a filename that merely contains digits alone', () => {
    const url = 'https://cdn.example.com/2026-12-10-liverpool.jpg';
    expect(upgradeImage(url)).toBe(url);
  });

  it('raises a small BBC iChef width and leaves a large one', () => {
    expect(upgradeImage('https://ichef.bbci.co.uk/ace/standard/240/cpsprodpb/d415/live/x.jpg')).toBe(
      'https://ichef.bbci.co.uk/ace/standard/976/cpsprodpb/d415/live/x.jpg',
    );
    expect(upgradeImage('https://ichef.bbci.co.uk/ace/standard/1024/cpsprodpb/d415/live/x.jpg')).toBe(
      'https://ichef.bbci.co.uk/ace/standard/1024/cpsprodpb/d415/live/x.jpg',
    );
  });

  it('refuses anything that is not an http picture', () => {
    expect(upgradeImage(undefined)).toBeUndefined();
    expect(upgradeImage('data:image/gif;base64,R0lGOD')).toBeUndefined();
  });
});

describe('headlines we cannot render', () => {
  it('keeps accents, diacritics and non-English Latin text', () => {
    expect(unreadableHere('Mbappé sauve le PSG à Lyon')).toBe(false);
    expect(unreadableHere('Gündoğan over zijn rentree bij Ajax')).toBe(false);
    expect(unreadableHere('Müller trifft doppelt gegen Köln')).toBe(false);
  });

  it('drops a headline written in another script', () => {
    expect(unreadableHere('皇马官方：姆巴佩当选球员')).toBe(true);
    expect(unreadableHere('ريال مدريد يفوز على برشلونة')).toBe(true);
  });

  it('is not fooled by a short string of punctuation', () => {
    expect(unreadableHere('1-0')).toBe(false);
  });
});

describe('no single publisher owning the page', () => {
  const fast = (n: number, source: string) =>
    Array.from({ length: n }, (_, i) =>
      item({ title: `${source} story ${i}`, url: `https://${source}.test/${i}`, source }),
    );

  it('breaks up a run from one source', () => {
    const out = balance([...fast(10, 'rmc'), ...fast(5, 'bbc')], 12);
    const firstSix = out.slice(0, 6).map((i) => i.source);
    expect(firstSix.filter((s) => s === 'rmc').length).toBeLessThanOrEqual(3);
  });

  it('never returns fewer items than it was given', () => {
    const input = [...fast(30, 'rmc'), ...fast(2, 'bbc')];
    expect(balance(input, 20)).toHaveLength(20);
  });

  it('keeps a single-source feed intact rather than truncating it', () => {
    const only = fast(8, 'nu');
    expect(balance(only, 8).map((i) => i.url).sort()).toEqual(only.map((i) => i.url).sort());
  });
});

describe('finding the stories about these two clubs', () => {
  const titles = [
    'Liverpool latest: Iraola reveals Van Dijk injury concern',
    'Leeds sack head coach after fourth straight defeat',
    'Arsenal and Chelsea both chase Brazilian winger',
    'Manchester City face points deduction',
  ];

  it('keeps a headline naming either side', () => {
    const kept = titles.filter((title) => mentionsForTest(title, ['Liverpool', 'Leeds United']));
    expect(kept).toEqual([titles[0], titles[1]]);
  });

  it('is not tripped by the filler words in a club name', () => {
    // "United", "City" and "Real" appear in half the clubs in Europe, so a
    // match on one of them would pull in everybody.
    expect(mentionsForTest('Man United beat West Ham', ['Leeds United', 'Liverpool'])).toBe(false);
    expect(mentionsForTest('Real Sociedad hold Betis', ['Real Madrid', 'Barcelona'])).toBe(false);
  });
});
