/** Shared helpers for our route handlers.
 *
 *  Every page reads the app through these endpoints, and a future iOS or
 *  Android client can use exactly the same ones. */

import { NextResponse } from 'next/server';
import { isLeagueId, LEAGUE_IDS } from './config/leagues';
import type { LeagueId } from './types';

export function ok<T>(data: T, seconds: number) {
  return NextResponse.json(data, {
    headers: {
      'cache-control': `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * 4}`,
    },
  });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: { 'cache-control': 'no-store' } });
}

/** Reads a `league` query parameter, defaulting to every configured league. */
export function leaguesFrom(params: URLSearchParams): LeagueId[] {
  const raw = params.get('league') ?? params.get('leagues');
  if (!raw || raw === 'all') return LEAGUE_IDS;
  const requested = raw.split(',').map((value) => value.trim()).filter(Boolean);
  const valid = requested.filter(isLeagueId);
  return valid.length ? valid : LEAGUE_IDS;
}

export function intParam(params: URLSearchParams, name: string, fallback: number, min: number, max: number): number {
  const raw = params.get(name);
  // `Number(null)` and `Number('')` are both 0, which is finite — so an absent
  // parameter would clamp to `min` and silently override the default.
  if (raw === null || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

/** Parses a YYYY-MM-DD query parameter as a UTC date. */
export function dateParam(params: URLSearchParams, name: string): Date | null {
  const raw = params.get(name);
  if (!raw) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}
