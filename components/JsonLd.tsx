import { graph } from '@/lib/seo';

/** schema.org structured data for the page, as one @graph. */
export function JsonLd({ nodes }: { nodes: Parameters<typeof graph> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: graph(...nodes) }} />;
}
