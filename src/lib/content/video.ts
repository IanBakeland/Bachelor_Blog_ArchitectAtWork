import { Node } from '@tiptap/core';

// Uploaded video block (Vercel Blob URL). Native <video controls>, no autoplay;
// preload="metadata" so readers only download it when they press play.
const MARKDOWN_LINE = /^\[▶ Video\]\((https:\/\/\S+?)\)[ \t]*(?:\n+|$)/;

export const Video = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return { src: { default: '' } };
  },

  parseHTML() {
    return [{ tag: 'video[src]', getAttrs: (el) => ({ src: el.getAttribute('src') ?? '' }) }];
  },

  renderHTML({ node }) {
    return [
      'figure',
      { class: 'embed embed--video' },
      [
        'video',
        {
          src: String(node.attrs.src ?? ''),
          controls: 'true',
          preload: 'metadata',
          playsinline: 'true',
        },
      ],
    ];
  },

  markdownTokenizer: {
    name: 'video',
    level: 'block',
    start: (src: string) => src.indexOf('[▶ Video]'),
    tokenize: (src: string) => {
      const m = MARKDOWN_LINE.exec(src);
      return m?.[1] ? { type: 'video', raw: m[0], src: m[1] } : undefined;
    },
  },

  parseMarkdown: (token) => ({ type: 'video', attrs: { src: String(token.src ?? '') } }),

  renderMarkdown: (node) => {
    const src = String(node.attrs?.src ?? '');
    return src ? `[▶ Video](${src})` : '';
  },
});
