import type { JSONContent } from '@tiptap/core';
import { describe, expect, it } from 'vitest';
import { fromMarkdown, toMarkdown } from '../../src/lib/content/markdown';
import { toHtml } from '../../src/lib/content/render';
import { sanitizeDoc } from '../../src/lib/content/sanitize';
import { isValidDoc } from '../../src/lib/content/validate';

const SRC = 'https://abc.public.blob.vercel-storage.com/videos/demo-x1.mp4';
const doc = (src: string): JSONContent => ({
  type: 'doc',
  content: [{ type: 'video', attrs: { src } }],
});

describe('video block', () => {
  it('is valid and renders a native player that does not preload the file', () => {
    expect(isValidDoc(doc(SRC))).toBe(true);
    const html = toHtml(doc(SRC));
    expect(html).toContain(`<video src="${SRC}"`);
    expect(html).toContain('controls');
    expect(html).toContain('preload="metadata"');
  });

  it('round-trips through Markdown', () => {
    const md = toMarkdown(doc(SRC));
    expect(md).toContain(`[▶ Video](${SRC})`);
    expect(fromMarkdown(md).content?.[0]).toMatchObject({ type: 'video', attrs: { src: SRC } });
  });

  it('drops non-https sources', () => {
    expect(sanitizeDoc(doc('javascript:alert(1)')).content?.[0]).toEqual({ type: 'paragraph' });
  });
});
