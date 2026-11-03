import { mergeAttributes, Node } from '@tiptap/core';

/** Allowed display widths (% of the reading column). */
export const FIGURE_WIDTHS = [25, 50, 75, 100] as const;

// Block image with an editable caption (the node's inline content) and a width.
// Markdown: ![alt](src "caption") on its own line. Width is not representable
// in Markdown, so it falls back to 100% on import (JSON stays the source of truth).
const FIGURE_LINE = /^!\[([^\]]*)\]\((\S+?)(?:\s+"((?:[^"\\]|\\.)*)")?\)[ \t]*(?:\n+|$)/;

export const Figure = Node.create({
  name: 'figure',
  group: 'block',
  content: 'inline*',
  marks: '',
  draggable: true,
  isolating: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: '' },
      width: {
        default: 100,
        parseHTML: (el) => Number(el.getAttribute('data-width')) || 100,
        renderHTML: (attrs) => ({ 'data-width': attrs.width }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure',
        contentElement: 'figcaption',
        getAttrs: (el) => {
          const img = (el as HTMLElement).querySelector('img');
          return img ? { src: img.getAttribute('src'), alt: img.getAttribute('alt') ?? '' } : false;
        },
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { src, alt, ...rest } = HTMLAttributes as { src: string; alt: string };
    return [
      'figure',
      mergeAttributes(rest, { class: 'figure' }),
      ['img', { src, alt: node.attrs.alt ?? alt ?? '', loading: 'lazy' }],
      ['figcaption', 0],
    ];
  },

  markdownTokenizer: {
    name: 'figure',
    level: 'block',
    start: (src: string) => src.indexOf('!['),
    tokenize: (src: string) => {
      const m = FIGURE_LINE.exec(src);
      if (!m) return undefined;
      return {
        type: 'figure',
        raw: m[0],
        alt: m[1] ?? '',
        src: m[2] ?? '',
        caption: (m[3] ?? '').replace(/\\"/g, '"'),
      };
    },
  },

  parseMarkdown: (token) => {
    const caption = String(token.caption ?? '');
    return {
      type: 'figure',
      attrs: { src: token.src, alt: token.alt ?? '', width: 100 },
      content: caption ? [{ type: 'text', text: caption }] : [],
    };
  },

  renderMarkdown: (node) => {
    const caption = (node.content ?? []).map((c: { text?: string }) => c.text ?? '').join('');
    const title = caption ? ` "${caption.replace(/"/g, '\\"')}"` : '';
    return `![${node.attrs?.alt ?? ''}](${node.attrs?.src ?? ''}${title})`;
  },
});
