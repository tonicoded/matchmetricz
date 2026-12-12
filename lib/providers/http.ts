/** The single door every external request goes through.
 *
 *  Nothing in the browser ever calls an external API: route handlers call this,
 *  it caches, throttles per host and fails soft so one dead source cannot take a
 *  page down. On Vercel the `next.revalidate` hint also puts the response in the
 *  platform Data Cache, which is what keeps us inside everyone's rate limits. */

import * as React from 'react';

/** ESPN's edge rejects non-browser agents with a 403, so we present a normal
 *  desktop UA. Requests stay throttled and cached: one polite reader, not a
 *  scraper. */
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export class SourceError extends Error {
  constructor(
    message: string,
    readonly source: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'SourceError';
  }
}

interface FetchOptions {
  /** Seconds the response stays fresh. */
  revalidate: number;
  source: string;
  timeoutMs?: number;
  headers?: Record<string, string>;
  /** Override the per-host concurrency limit for a fragile source. */
  concurrency?: number;
}

/** Requests in flight per host, and who is waiting for a slot. */
const inFlight = new Map<string, number>();
const waiting = new Map<string, (() => void)[]>();

/** How many requests may be open to one host at a time.
 *
 *  Strict serialisation was politeness taken too far: a week of fixtures is
 *  dozens of calls to the same host, and one-at-a-time turned a 700ms page
 *  into a 25-second one. A small pool is still a well-behaved client — a
 *  browser opens six connections per host for exactly this reason. */
const MAX_CONCURRENT_PER_HOST = 6;

async function withSlot<T>(host: string, limit: number, run: () => Promise<T>): Promise<T> {
  const open = inFlight.get(host) ?? 0;
  if (open >= limit) {
    await new Promise<void>((resolve) => {
      const queue = waiting.get(host) ?? [];
      queue.push(resolve);
      waiting.set(host, queue);
    });
  }
  inFlight.set(host, (inFlight.get(host) ?? 0) + 1);
  try {
    return await run();
  } finally {
    inFlight.set(host, Math.max(0, (inFlight.get(host) ?? 1) - 1));
    const next = waiting.get(host)?.shift();
    if (next) next();
  }
}

/** The least time a fetch may sit in the Data Cache during this render.
 *
 *  In Next 14 the shortest `next.revalidate` of any fetch on a page becomes the
 *  page's own revalidate. One live scoreboard (15s) therefore turned a page
 *  meant to rebuild every ten minutes into one that rebuilt -- model and all --
 *  every fifteen seconds someone looked at it, and Vercel bills that CPU. A page
 *  that is happy to be N seconds old calls `minimumFreshness(N)` first; its
 *  fetches then accept data up to N seconds old. Scoped to the render through
 *  React's request cache, so route handlers and per-request pages (the live
 *  match page, /api/matches) keep each source's own short window. */
const floor: () => { seconds: number } = (() => {
  const cache = (React as unknown as { cache?: <F extends (...args: never[]) => unknown>(fn: F) => F }).cache;
  return typeof cache === 'function' ? cache(() => ({ seconds: 0 })) : () => ({ seconds: 0 });
})();
export function minimumFreshness(seconds: number) {
  floor().seconds = Math.max(floor().seconds, seconds);
}

async function request(url: string, options: FetchOptions): Promise<Response> {
  const { source, timeoutMs = 12_000, headers = {}, concurrency } = options;
  const host = new URL(url).host;
  const revalidate = Math.max(options.revalidate, floor().seconds);
  return withSlot(host, concurrency ?? MAX_CONCURRENT_PER_HOST, async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'user-agent': UA, accept: '*/*', ...headers },
        // `next.revalidate` is Next's Data Cache hint. Outside the Next
        // runtime (the probe and backtest scripts) it is simply ignored.
        next: { revalidate },
      } as RequestInit & { next: { revalidate: number } });
      if (!response.ok) {
        throw new SourceError(`${source} responded ${response.status}`, source, response.status);
      }
      return response;
    } catch (error) {
      if (error instanceof SourceError) throw error;
      const reason = error instanceof Error ? error.message : 'request failed';
      throw new SourceError(`${source} unreachable: ${reason}`, source);
    } finally {
      clearTimeout(timer);
    }
  });
}

export async function fetchJson<T = unknown>(url: string, options: FetchOptions): Promise<T> {
  const response = await request(url, { ...options, headers: { accept: 'application/json', ...options.headers } });
  try {
    return (await response.json()) as T;
  } catch {
    throw new SourceError(`${options.source} returned malformed JSON`, options.source);
  }
}

export async function fetchText(url: string, options: FetchOptions): Promise<string> {
  const response = await request(url, options);
  return response.text();
}

/** Runs a source and swallows its failure, so a widget can degrade on its own. */
export async function soft<T>(run: () => Promise<T>, fallback: T, label?: string): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[source] ${label ?? 'request'} failed:`, (error as Error).message);
    }
    return fallback;
  }
}

/** Process-local memo on top of the fetch cache: keeps a fitted model or a parsed
 *  CSV in the warm lambda rather than re-deriving it on every request. */
const memo = new Map<string, { value: unknown; expires: number }>();
const inflight = new Map<string, Promise<unknown>>();

export function memoize<T>(key: string, ttlSeconds: number, produce: () => Promise<T>): Promise<T> {
  return memoizeFor(key, produce, () => ttlSeconds);
}

/** `memoize`, but the lifetime is decided after seeing the result.
 *
 *  This matters when a source can fail soft: a track record computed while one
 *  league's history was unreachable is still usable, but caching it for six
 *  hours would pin a degraded number to the page. `ttlFor` can return a short
 *  lifetime — or 0 to skip caching entirely — for an incomplete result. */
export function memoizeFor<T>(
  key: string,
  produce: () => Promise<T>,
  ttlFor: (value: T) => number,
): Promise<T> {
  const hit = memo.get(key);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value as T);
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const promise = produce()
    .then((value) => {
      const ttl = ttlFor(value);
      if (ttl > 0) memo.set(key, { value, expires: Date.now() + ttl * 1000 });
      else memo.delete(key);
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}
