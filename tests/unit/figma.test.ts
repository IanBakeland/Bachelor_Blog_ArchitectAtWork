import type { JSONContent } from '@tiptap/core';
import { describe, expect, it } from 'vitest';
import { figmaEmbedSrc } from '../../src/lib/content/figma';
import { fromMarkdown, toMarkdown } from '../../src/lib/content/markdown';
import { toHtml } from '../../src/lib/content/render';
import { isValidDoc } from '../../src/lib/content/validate';

const DESIGN = 'https://www.figma.com/design/BAZsTPbh6W1r66Bdo/Arrival-zone?node-id=0-3&t=abc123';
const doc = (url: string): JSONContent => ({
  type: 'doc',
  content: [{ type: 'figmaEmbed', attrs: { url } }],
});

describe('figmaEmbedSrc', () => {
  it('turns Figma share links into embed.figma.com URLs (keeps node-id, drops tracking)', () => {
    expect(figmaEmbedSrc(DESIGN)).toBe(
      'https://embed.figma.com/design/BAZsTPbh6W1r66Bdo?embed-host=thesis-blog&node-id=0-3',
    );
    expect(
      figmaEmbedSrc('https://www.figma.com/proto/BAZsTPbh6W1r66Bdo/X?starting-point-node-id=1-2'),
    ).toBe(
      'https://embed.figma.com/proto/BAZsTPbh6W1r66Bdo?embed-host=thesis-blog&starting-point-node-id=1-2',
    );
    expect(figmaEmbedSrc('https://figma.com/board/BAZsTPbh6W1r66Bdo')).toContain('/board/');
    expect(figmaEmbedSrc('https://www.figma.com/file/BAZsTPbh6W1r66Bdo/Old')).toContain(
      'embed.figma.com/design/', // legacy /file/ links are design files
    );
  });

  it('rejects anything that is not a figma.com file link', () => {
    for (const bad of [
      'http://www.figma.com/design/BAZsTPbh6W1r66Bdo', // not https
      'https://figma.com.evil.com/design/BAZsTPbh6W1r66Bdo',
      'https://evil.com/?https://www.figma.com/design/BAZsTPbh6W1r66Bdo',
      'https://www.figma.com/community/file/123',
      'javascript:alert(1)',
      '',
    ])
      expect(figmaEmbedSrc(bad)).toBeNull();
  });
});

describe('Figma embed block', () => {
  it('renders a lazy, sandboxed iframe plus a link for readers', () => {
    const html = toHtml(doc(DESIGN));
    expect(html).toContain(
      'src="https://embed.figma.com/design/BAZsTPbh6W1r66Bdo?embed-host=thesis-blog',
    );
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('sandbox="allow-scripts');
    expect(html).toContain('Open in Figma');
    expect(isValidDoc(doc(DESIGN))).toBe(true);
  });

  it('drops embeds whose link is not Figma (stored JSON is never trusted)', () => {
    const html = toHtml(doc('https://evil.com/page'));
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('evil.com');
  });

  it('exports to Markdown as a readable link and imports it back as an embed', () => {
    const markdown = toMarkdown(doc(DESIGN));
    expect(markdown.trim()).toBe(`[View in Figma](${DESIGN})`);
    expect(fromMarkdown(markdown).content?.[0]).toEqual({
      type: 'figmaEmbed',
      attrs: { url: DESIGN },
    });
  });
});
