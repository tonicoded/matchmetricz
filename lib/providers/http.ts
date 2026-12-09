/** The single door every external request goes through.
 *
 *  Nothing in the browser ever calls an external API: route handlers call this,
 *  it caches, throttles per host and fails soft so one dead source cannot take a
 *  page down. On Vercel the `next.revalidate` hint also puts the response in the
 *  platform Data Cache, which is what keeps us inside everyone's rate limits. */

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
  /** Minimum gap between two requests to the same host, in ms. */
  minIntervalMs?: number;
}

const lastRequestAt = new Map<string, number>();
const hostQueue = new Map<string, Promise<unknown>>();

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Serialises requests per host and keeps a polite minimum gap between them. */
async function throttled<T>(host: string, gap: number, run: () => Promise<T>): Promise<T> {
  const previous = hostQueue.get(host) ?? Promise.resolve();
  const next = previous.then(async () => {
    const since = Date.now() - (lastRequestAt.get(host) ?? 0);
    if (since < gap) await sleep(gap - since);
    lastRequestAt.set(host, Date.now());
    return run();
  });
  hostQueue.set(
    host,
    next.catch(() => undefined),
  );
  return next;
}

async function request(url: string, options: FetchOptions): Promise<Response> {
  const { revalidate, source, timeoutMs = 12_000, headers = {}, minIntervalMs = 120 } = options;
  const host = new URL(url).host;
  return throttled(host, minIntervalMs, async () => {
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
