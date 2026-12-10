import type { NewsItem } from '@/lib/types';
import { Empty } from './ui';

export function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days}d ago`;
}

/** A publisher's initials, tinted.
 *
 *  Not a favicon: fetching one means telling a third party which article the
 *  reader is looking at, and this feed already keeps every request on our own
 *  side. The hue comes from the name itself, so the BBC is the same colour in
 *  every list, on every page, without a lookup table to maintain. */
function sourceHue(source: string): number {
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) hash = (hash * 31 + source.charCodeAt(i)) % 360;
  return hash;
}

function initials(source: string): string {
  const words = source.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function SourceMark({ source, size = 20 }: { source: string; size?: number }) {
  const hue = sourceHue(source);
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-[6px] font-bold leading-none"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        // Low chroma on purpose: twenty publishers in one column should look
        // like a list, not a box of highlighters.
        background: `hsl(${hue} 34% 22%)`,
        color: `hsl(${hue} 46% 76%)`,
      }}
    >
      {initials(source)}
    </span>
  );
}

function Byline({ item, tone = 'muted' }: { item: NewsItem; tone?: 'muted' | 'bright' }) {
  return (
    <p className="flex min-w-0 items-center gap-2 text-[11.5px]">
      <SourceMark source={item.source} size={17} />
      <span className={`truncate font-medium ${tone === 'bright' ? 'text-silver' : 'text-muted'}`}>
        {item.source}
      </span>
      <span className="text-faint" aria-hidden>
        ·
      </span>
      <time dateTime={item.publishedAt} suppressHydrationWarning className="shrink-0 text-faint">
        {timeAgo(item.publishedAt)}
      </time>
    </p>
  );
}

/** Editorial picture.
 *
 *  `no-referrer` matters: several publishers serve a placeholder, or nothing,
 *  when an image is requested from a domain that is not theirs. The tinted
 *  tile underneath is what shows if one still refuses, so a slow or missing
 *  picture is a quiet rectangle rather than a broken-image glyph.
 *
 *  The pictures are hotlinked from the publisher and never copied onto our
 *  own storage. */
function Shot({
  item,
  className = '',
  sizes,
}: {
  item: NewsItem;
  className?: string;
  sizes?: string;
}) {
  return (
    <span className={`relative block overflow-hidden bg-[#222A24] ${className}`}>
      {item.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.image}
          alt=""
          loading="lazy"
          decoding="async"
          sizes={sizes}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/[0.06]"
      />
    </span>
  );
}

const LINK = 'focus-ring group block overflow-hidden';

/** The lead story. One per feed, and the only picture given room to breathe. */
export function NewsLead({ item, tall = false }: { item: NewsItem; tall?: boolean }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer noopener"
      className={`${LINK} card tap !border-line`}
    >
      <Shot
        item={item}
        sizes="(max-width: 1024px) 100vw, 60vw"
        className={tall ? 'aspect-[16/10] w-full' : 'aspect-[16/9] w-full'}
      />
      <span className="block p-4 sm:p-5">
        <span className="block text-[17px] font-semibold leading-[1.28] tracking-[-0.011em] text-chalk sm:text-[21px]">
          {item.title}
        </span>
        {item.description && (
          <span className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-muted">
            {item.description}
          </span>
        )}
        <span className="mt-3.5 block">
          <Byline item={item} tone="bright" />
        </span>
      </span>
    </a>
  );
}

/** The workhorse of the grid: picture, headline, byline. */
export function NewsCard({ item }: { item: NewsItem }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer noopener"
      className={`${LINK} card tap !border-line flex h-full flex-col`}
    >
      <Shot item={item} sizes="(max-width: 768px) 100vw, 33vw" className="aspect-[16/9] w-full" />
      <span className="flex flex-1 flex-col p-3.5">
        <span className="line-clamp-3 text-[13.5px] font-semibold leading-[1.35] text-chalk">
          {item.title}
        </span>
        <span className="mt-auto block pt-3">
          <Byline item={item} />
        </span>
      </span>
    </a>
  );
}

/** The dashboard's single story: picture beside the headline, with the
 *  standfirst that the feeds already give us. */
export function NewsFeature({ item }: { item: NewsItem }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer noopener"
      className={`${LINK} group flex gap-3.5 rounded-[var(--r-md)] p-2 transition-colors hover:bg-white/[0.035]`}
    >
      <Shot item={item} sizes="200px" className="aspect-[4/3] w-[136px] shrink-0 self-start rounded-[11px]" />
      <span className="flex min-w-0 flex-1 flex-col py-0.5">
        <span className="line-clamp-2 text-[13.5px] font-semibold leading-[1.32] text-chalk">
          {item.title}
        </span>
        {item.description && (
          <span className="mt-1.5 line-clamp-2 text-[12px] leading-snug text-muted">
            {item.description}
          </span>
        )}
        <span className="mt-auto block pt-2">
          <Byline item={item} />
        </span>
      </span>
    </a>
  );
}

/** Compact row for a sidebar or a narrow column. */
export function NewsRow({ item }: { item: NewsItem }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer noopener"
      className="focus-ring group flex items-start gap-3 rounded-[var(--r-md)] p-2 transition-colors hover:bg-white/[0.035]"
    >
      <Shot item={item} sizes="96px" className="aspect-[4/3] w-[92px] shrink-0 rounded-[9px]" />
      <span className="min-w-0 flex-1 py-0.5">
        <span className="line-clamp-2 text-[12.5px] font-medium leading-[1.36] text-silver transition-colors group-hover:text-chalk">
          {item.title}
        </span>
        <span className="mt-1.5 block">
          <Byline item={item} />
        </span>
      </span>
    </a>
  );
}

/** Dashboard panel: one lead, then rows. */
export function NewsList({ items, lead = true }: { items: NewsItem[]; lead?: boolean }) {
  if (!items.length) {
    return (
      <Empty
        title="No headlines right now"
        detail="The feeds are quiet or temporarily unreachable. This panel refreshes on its own."
      />
    );
  }
  const [first, ...rest] = items;
  return (
    <div className="flex flex-col gap-1.5 p-3 sm:p-3.5">
      {lead ? <NewsLead item={first} /> : <NewsRow item={first} />}
      {rest.map((item) => (
        <NewsRow key={item.id} item={item} />
      ))}
    </div>
  );
}
