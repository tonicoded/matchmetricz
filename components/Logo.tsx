import Image from 'next/image';
import Link from 'next/link';

/** The wordmark: "Match" in white, "Metricz" in the brand gradient, next to
 *  the speed-lined M from the logo file. */
export function Wordmark({ size = 'md', href = '/' }: { size?: 'sm' | 'md' | 'lg'; href?: string | null }) {
  const dimensions = { sm: 26, md: 32, lg: 44 }[size];
  const text = { sm: 'text-[17px]', md: 'text-[21px]', lg: 'text-[30px]' }[size];

  const inner = (
    <span className="flex items-center gap-2.5">
      <Image
        src="/logo.png"
        alt=""
        width={dimensions * 2.6}
        height={dimensions}
        priority
        className="h-auto w-auto"
        style={{ height: dimensions, width: 'auto' }}
      />
      <span className={`font-display font-extrabold italic leading-none tracking-tight ${text}`}>
        <span className="text-chalk">Match</span>
        <span className="brand-text">Metricz</span>
      </span>
    </span>
  );

  if (!href) return inner;
  return (
    <Link href={href} className="focus-ring rounded-md" aria-label="MatchMetricz home">
      {inner}
    </Link>
  );
}
