import type { JSONContent } from '@tiptap/core';
import { describe, expect, it } from 'vitest';
import { fromMarkdown, toMarkdown } from '../../src/lib/content/markdown';
import { toHtml } from '../../src/lib/content/render';
import { sanitizeDoc } from '../../src/lib/content/sanitize';
import { toSearchText } from '../../src/lib/content/search-text';
import { uniqueSlug } from '../../src/lib/slug';
import { fullPost } from '../fixtures/full-post';

/** What must survive a Markdown round trip: structure, text, marks and meaningful attrs. */
const KEPT_ATTRS = ['level', 'language', 'checked', 'src', 'alt'];
function semantic(node: JSONContent): unknown {
  const attrs = Object.fromEntries(
    Object.entries(node.attrs ?? {}).filter(([k, v]) => KEPT_ATTRS.includes(k) && v != null),
  );
  return {
    type: node.type,
    ...(Object.keys(attrs).length ? { attrs } : {}),
    ...(node.text ? { text: node.text } : {}),
    ...(node.marks?.length
      ? { marks: node.marks.map((m) => [m.type, m.attrs?.href].filter(Boolean)) }
      : {}),
    ...(node.content?.length ? { content: node.content.map(semantic) } : {}),
  };
}

describe('Markdown round trip (every supported block)', () => {
  const markdown = toMarkdown(fullPost);

  it('JSON → Markdown → JSON keeps structure, text, marks and attributes', () => {
    expect(semantic(fromMarkdown(markdown))).toEqual(semantic(fullPost));
  });

  it('produces readable, standard Markdown', () => {
    expect(markdown).toContain('# Stakeholder analysis');
    expect(markdown).toContain('**bold**');
    expect(markdown).toContain('- [x] Send questions');
    expect(markdown).toContain('```ts');
    expect(markdown).toContain('| Topic | Owner |');
    expect(markdown).toContain(
      '![Stakeholder map](https://example.public.blob.vercel-storage.com/posts/map.png "Three rings of stakeholders")',
    );
  });

  it('Markdown → JSON → Markdown is stable', () => {
    expect(toMarkdown(fromMarkdown(markdown))).toBe(markdown);
  });

  it('figure captions with quotes survive', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'figure',
          attrs: { src: 'https://x.test/a.png', alt: 'a', width: 50 },
          content: [{ type: 'text', text: 'The "black box" look' }],
        },
      ],
    };
    expect(semantic(fromMarkdown(toMarkdown(doc)))).toEqual(semantic(doc));
  });
});

describe('HTML rendering', () => {
  const html = toHtml(fullPost);

  it('matches the snapshot', async () => {
    await expect(html).toMatchFileSnapshot('../fixtures/__snapshots__/full-post.html');
  });

  it('highlights code blocks like the editor', () => {
    expect(html).toContain('<code class="language-ts"><span class="hljs-keyword">const</span>');
  });

  it('renders figures with caption and read-only checklists', () => {
    expect(html).toMatch(
      /<figure[^>]*><img src="https:\/\/example[^"]+" alt="Stakeholder map"[^>]*\/><figcaption>Three rings of stakeholders<\/figcaption><\/figure>/,
    );
    expect(html).toContain('<input type="checkbox" disabled checked="checked"/>');
  });

  it('escapes text instead of rendering HTML from it', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: '<script>alert(1)</script>' }] },
      ],
    };
    expect(toHtml(doc)).not.toContain('<script>');
  });
});

describe('sanitizeDoc', () => {
  it('drops unsafe links but keeps the text', () => {
    const doc: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'click',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
          ],
        },
      ],
    };
    const html = toHtml(doc);
    expect(html).not.toContain('javascript:');
    expect(html).toContain('click');
  });

  it('keeps http(s), mailto and relative links', () => {
    for (const href of ['https://a.test', 'http://a.test', 'mailto:a@b.test', '/blog/x', '#top']) {
      const doc: JSONContent = {
        type: 'paragraph',
        content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href } }] }],
      };
      expect(sanitizeDoc(doc).content?.[0]?.marks).toHaveLength(1);
    }
  });

  it('turns non-https images into their caption text', () => {
    const doc: JSONContent = {
      type: 'figure',
      attrs: { src: 'data:image/png;base64,AAA' },
      content: [{ type: 'text', text: 'cap' }],
    };
    expect(sanitizeDoc(doc)).toEqual({
      type: 'paragraph',
      content: [{ type: 'text', text: 'cap' }],
    });
  });
});

describe('toSearchText', () => {
  it('collects title, excerpt and all body text, lowercased', () => {
    const text = toSearchText(fullPost, 'My Title', 'An Excerpt');
    expect(text.startsWith('my title an excerpt stakeholder analysis')).toBe(true);
    for (const word of [
      'architects',
      'plan interviews',
      'distance(thumb',
      'luna',
      'three rings of stakeholders',
    ]) {
      expect(text).toContain(word);
    }
    expect(text).not.toMatch(/\s{2,}|[A-Z]/);
  });
});

describe('uniqueSlug', () => {
  it('returns the base slug when free, else appends -2, -3 …', async () => {
    const taken = new Set(['stakeholder-analysis', 'stakeholder-analysis-2']);
    const check = async (s: string) => taken.has(s);
    expect(await uniqueSlug('Something New', check)).toBe('something-new');
    expect(await uniqueSlug('Stakeholder Analysis', check)).toBe('stakeholder-analysis-3');
    expect(await uniqueSlug('!!!', check)).toBe('post');
  });
});

describe('isValidDoc', () => {
  it('accepts the full fixture and rejects unknown or broken nodes', async () => {
    const { isValidDoc } = await import('../../src/lib/content/validate');
    expect(isValidDoc(fullPost)).toBe(true);
    expect(isValidDoc({ type: 'doc', content: [{ type: 'script', text: 'x' }] })).toBe(false);
    expect(
      isValidDoc({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'heading' }] }] }),
    ).toBe(false);
    expect(isValidDoc('nope')).toBe(false);
  });
});

describe('headings / table of contents', () => {
  it('gives unique readable ids that match the rendered HTML', async () => {
    const { headings, tableOfContents } = await import('../../src/lib/content/toc');
    const h = (level: number, text: string): JSONContent => ({
      type: 'heading',
      attrs: { level },
      content: [{ type: 'text', text }],
    });
    const doc: JSONContent = {
      type: 'doc',
      content: [
        h(1, 'Intro'),
        h(2, 'How it works'),
        h(3, 'Pinch'),
        h(2, 'How it works'),
        h(2, '!!!'),
      ],
    };
    const list = headings(doc);
    expect(list.map((x) => x.id)).toEqual([
      'intro',
      'how-it-works',
      'pinch',
      'how-it-works-2',
      'section',
    ]);
    expect(tableOfContents(doc)).toHaveLength(4); // H1 excluded
    const html = toHtml(doc);
    for (const { id } of list) expect(html).toContain(`id="${id}"`);
    expect(tableOfContents({ type: 'doc', content: [h(2, 'A'), h(2, 'B')] })).toEqual([]);
  });
});
