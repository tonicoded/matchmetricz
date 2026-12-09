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

function Meta({ item }: { item: NewsItem }) {
  return (
    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-faint">
      <span className="truncate font-medium text-muted">{item.source}</span>
      <span aria-hidden>·</span>
      <time dateTime={item.publishedAt} suppressHydrationWarning>{timeAgo(item.publishedAt)}</time>
    </p>
  );
}

/** The lead story: image on top, headline over it. */
export function NewsLead({ item }: { item: NewsItem }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer noopener"
      className="focus-ring group relative block overflow-hidden rounded-[13px] border border-line"
    >
      {item.image && (
        // Editorial thumbnails are hotlinked from the publisher, never bundled.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.image}
          alt=""
          loading="lazy"
          className="h-40 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      )}
      <div className={item.image ? 'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent p-3.5 pt-10' : 'p-3.5'}>
        <p className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-chalk">{item.title}</p>
        <Meta item={item} />
      </div>
    </a>
  );
}

export function NewsRow({ item }: { item: NewsItem }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer noopener"
      className="focus-ring group flex gap-3 rounded-[11px] p-2 transition-colors hover:bg-white/[0.03]"
    >
      {/* No placeholder when a feed carries no thumbnail: a column of empty
          grey rectangles looks like a failed load. The headline simply takes
          the full width instead. */}
      {item.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.image}
          alt=""
          loading="lazy"
          className="h-14 w-[72px] shrink-0 rounded-[9px] object-cover"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[12.5px] font-medium leading-snug text-silver transition-colors group-hover:text-chalk">
          {item.title}
        </span>
        <Meta item={item} />
      </span>
    </a>
  );
}

export function NewsList({ items, lead = true }: { items: NewsItem[]; lead?: boolean }) {
  if (!items.length) {
    return <Empty title="No headlines right now" detail="The feeds are quiet or temporarily unreachable. This panel refreshes on its own." />;
  }
  const [first, ...rest] = items;
  return (
    <div className="flex flex-col gap-2 p-3 sm:p-4">
      {lead ? <NewsLead item={first} /> : <NewsRow item={first} />}
      {rest.map((item) => (
        <NewsRow key={item.id} item={item} />
      ))}
    </div>
  );
}
