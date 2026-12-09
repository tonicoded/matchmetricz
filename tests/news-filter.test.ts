import { describe, expect, it } from 'vitest';
import { dedupe } from '../lib/providers/news';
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
