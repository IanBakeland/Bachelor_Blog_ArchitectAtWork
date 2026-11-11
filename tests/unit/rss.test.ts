import { describe, expect, it } from 'vitest';
import { buildRss } from '../../src/lib/content/rss';

describe('buildRss', () => {
  const xml = buildRss({ title: 'Thesis Blog', description: 'A & B', origin: 'https://x.app' }, [
    {
      title: 'Coach <meeting> & "notes"',
      slug: 'weekly-meeting-with-the-coach-10-nov',
      excerpt: '',
      publishedAt: new Date('2026-11-10T09:00:00Z'),
      category: 'ux',
      author: 'Luna',
    },
  ]);

  it('links items to /blog/<slug>', () => {
    expect(xml).toContain('<link>https://x.app/blog/weekly-meeting-with-the-coach-10-nov</link>');
  });
  it('escapes XML', () => {
    expect(xml).toContain('<title>Coach &lt;meeting&gt; &amp; &quot;notes&quot;</title>');
    expect(xml).toContain('<description>A &amp; B</description>');
  });
  it('writes optional fields only when present', () => {
    expect(xml).toContain('<pubDate>Tue, 10 Nov 2026 09:00:00 GMT</pubDate>');
    expect(xml).toContain('<category>UX</category><dc:creator>Luna</dc:creator>');
    expect(xml.match(/<description>/g)).toHaveLength(1); // empty excerpt → no item description
  });
});
