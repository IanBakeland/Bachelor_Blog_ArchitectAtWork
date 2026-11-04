import { Node } from '@tiptap/core';

// Figma embed block. Stores the normal Figma link (as copied from Figma's "Share" dialog);
// the iframe src is derived from it, and only figma.com links are accepted.
// Embed format: https://developers.figma.com/docs/embeds/embed-figma-file/
const FIGMA_LINK =
  /^https:\/\/(?:www\.|embed\.)?figma\.com\/(file|design|proto|board|slides|deck)\/([A-Za-z0-9]{10,64})(?:\/[^?#\s]*)?(?:\?([^#\s]*))?(?:#\S*)?$/;
const KEEP_PARAMS = ['node-id', 'starting-point-node-id', 'page-id', 'scaling', 'content-scaling'];
const EMBED_HOST = 'thesis-blog';

/** The embed.figma.com iframe URL for a Figma link, or null when it isn't a Figma file link. */
export function figmaEmbedSrc(link: string): string | null {
  const m = FIGMA_LINK.exec(link.trim());
  if (!m?.[1] || !m[2]) return null;
  const type = m[1] === 'file' ? 'design' : m[1]; // old /file/ links are design files
  const from = new URLSearchParams(m[3] ?? '');
  const params = new URLSearchParams({ 'embed-host': EMBED_HOST });
  for (const key of KEEP_PARAMS) {
    const value = from.get(key);
    if (value) params.set(key, value);
  }
  return `https://embed.figma.com/${type}/${m[2]}?${params}`;
}

// Markdown: a link labelled "View in Figma" on its own line (readable anywhere, round-trips back).
const MARKDOWN_LINE = /^\[View in Figma\]\((\S+?)\)[ \t]*(?:\n+|$)/;

export const FigmaEmbed = Node.create({
  name: 'figmaEmbed',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return { url: { default: '' } };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-figma]',
        getAttrs: (el) => ({ url: el.getAttribute('data-figma') ?? '' }),
      },
    ];
  },

  renderHTML({ node }) {
    const url = String(node.attrs.url ?? '');
    const src = figmaEmbedSrc(url) ?? 'about:blank';
    return [
      'figure',
      { class: 'embed embed--figma', 'data-figma': url },
      [
        'iframe',
        {
          src,
          title: 'Figma design (interactive)',
          loading: 'lazy', // only loads when the reader scrolls near it
          allowfullscreen: 'true',
          referrerpolicy: 'strict-origin-when-cross-origin',
          sandbox: 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox',
        },
      ],
      ['figcaption', ['a', { href: url, rel: 'noopener noreferrer nofollow' }, 'Open in Figma ↗']],
    ];
  },

  markdownTokenizer: {
    name: 'figmaEmbed',
    level: 'block',
    start: (src: string) => src.indexOf('[View in Figma]'),
    tokenize: (src: string) => {
      const m = MARKDOWN_LINE.exec(src);
      return m?.[1] && figmaEmbedSrc(m[1])
        ? { type: 'figmaEmbed', raw: m[0], url: m[1] }
        : undefined;
    },
  },

  parseMarkdown: (token) => ({ type: 'figmaEmbed', attrs: { url: String(token.url ?? '') } }),

  renderMarkdown: (node) => {
    const url = String(node.attrs?.url ?? '');
    return url ? `[View in Figma](${url})` : '';
  },
});
