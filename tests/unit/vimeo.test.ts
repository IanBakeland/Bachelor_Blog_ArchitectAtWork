import type { JSONContent } from '@tiptap/core';
import { describe, expect, it } from 'vitest';
import { fromMarkdown, toMarkdown } from '../../src/lib/content/markdown';
import { toHtml } from '../../src/lib/content/render';
import { isValidDoc } from '../../src/lib/content/validate';
import { vimeoEmbedSrc } from '../../src/lib/content/vimeo';

const LINK = 'https://vimeo.com/76979871';
const doc = (url: string): JSONContent => ({
  type: 'doc',
  content: [{ type: 'vimeoEmbed', attrs: { url } }],
});

describe('vimeoEmbedSrc', () => {
  it('turns Vimeo links into player URLs without tracking', () => {
    expect(vimeoEmbedSrc(LINK)).toBe('https://player.vimeo.com/video/76979871?dnt=1');
    expect(vimeoEmbedSrc('https://vimeo.com/76979871/a1b2c3d4e5')).toBe(
      'https://player.vimeo.com/video/76979871?h=a1b2c3d4e5&dnt=1', // unlisted: hash kept
    );
    expect(vimeoEmbedSrc('https://player.vimeo.com/video/76979871?h=a1b2c3d4e5&badge=0')).toBe(
      'https://player.vimeo.com/video/76979871?h=a1b2c3d4e5&dnt=1',
    );
    expect(vimeoEmbedSrc('https://vimeo.com/channels/staffpicks/76979871?share=copy')).toBe(
      'https://player.vimeo.com/video/76979871?dnt=1',
    );
  });

  it('rejects anything that is not a vimeo.com video link', () => {
    for (const bad of [
      'http://vimeo.com/76979871', // not https
      'https://vimeo.com.evil.com/76979871',
      'https://evil.com/?https://vimeo.com/76979871',
      'https://vimeo.com/user123',
      'https://www.youtube.com/watch?v=abc',
      'javascript:alert(1)',
      '',
    ])
      expect(vimeoEmbedSrc(bad)).toBeNull();
  });
});

describe('Vimeo embed block', () => {
  it('renders a lazy player iframe plus a link for readers', () => {
    const html = toHtml(doc(LINK));
    expect(html).toContain('src="https://player.vimeo.com/video/76979871?dnt=1"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('allow="autoplay; fullscreen; picture-in-picture"');
    expect(html).toContain('Open in Vimeo');
    expect(isValidDoc(doc(LINK))).toBe(true);
  });

  it('drops embeds whose link is not Vimeo', () => {
    const html = toHtml(doc('https://evil.com/76979871'));
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('evil.com');
  });

  it('round-trips through Markdown', () => {
    const markdown = toMarkdown(doc(LINK));
    expect(markdown.trim()).toBe(`[Watch on Vimeo](${LINK})`);
    expect(fromMarkdown(markdown).content?.[0]).toEqual({
      type: 'vimeoEmbed',
      attrs: { url: LINK },
    });
  });
});
