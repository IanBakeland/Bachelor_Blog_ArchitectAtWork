import { categoryLabel, type Category } from '../../config/categories';

export interface RssItem {
  title: string;
  slug: string;
  excerpt: string;
  publishedAt?: Date;
  category?: Category;
  author?: string;
}

const escapeXml = (s: string) =>
  s.replace(
    /[<>&'"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] ?? c,
  );

/** RSS 2.0 feed of published posts. `origin` is e.g. "https://example.vercel.app". */
export function buildRss(
  channel: { title: string; description: string; origin: string },
  items: RssItem[],
): string {
  const e = escapeXml;
  const entries = items.map((p) => {
    const link = `${channel.origin}/blog/${encodeURIComponent(p.slug)}`;
    return [
      '<item>',
      `<title>${e(p.title)}</title>`,
      `<link>${e(link)}</link>`,
      `<guid isPermaLink="true">${e(link)}</guid>`,
      p.excerpt && `<description>${e(p.excerpt)}</description>`,
      p.publishedAt && `<pubDate>${p.publishedAt.toUTCString()}</pubDate>`,
      p.category && `<category>${e(categoryLabel(p.category))}</category>`,
      p.author && `<dc:creator>${e(p.author)}</dc:creator>`,
      '</item>',
    ]
      .filter(Boolean)
      .join('');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">',
    '<channel>',
    `<title>${e(channel.title)}</title>`,
    `<link>${e(channel.origin)}/blog</link>`,
    `<atom:link href="${e(channel.origin)}/rss.xml" rel="self" type="application/rss+xml"/>`,
    `<description>${e(channel.description)}</description>`,
    '<language>en</language>',
    ...entries,
    '</channel>',
    '</rss>',
  ].join('\n');
}
