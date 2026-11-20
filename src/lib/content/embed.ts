import { Node } from '@tiptap/core';

/** A block that embeds a third-party page from a pasted share link (Figma, Vimeo…). */
export interface LinkEmbed {
  /** Node type in the TipTap JSON. */
  name: string;
  /** "Figma": used for the class, data attribute, link label and editor texts. */
  provider: string;
  /** The iframe URL for a pasted link, or null when the link isn't accepted. */
  toSrc: (link: string) => string | null;
  /** Markdown: `[markdownLabel](link)` on its own line. */
  markdownLabel: string;
  /** Extra iframe attributes (title, allow…). */
  iframe: Record<string, string>;
  placeholder: string;
  hint: string;
  error: string;
}

/** A pasted share link, or the `src` of a pasted `<iframe>` embed code (Vimeo/Figma "Embed"). */
export function linkFromPaste(text: string): string {
  const src = /<iframe\b[^>]*\ssrc="([^"]+)"/i.exec(text)?.[1];
  return (src ? src.replace(/&amp;/g, '&') : text).trim();
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function linkEmbedNode(e: LinkEmbed) {
  const slug = e.provider.toLowerCase();
  const line = new RegExp(`^\\[${escapeRe(e.markdownLabel)}\\]\\((\\S+?)\\)[ \\t]*(?:\\n+|$)`);
  return Node.create({
    name: e.name,
    group: 'block',
    atom: true,
    draggable: true,

    addAttributes() {
      return { url: { default: '' } };
    },

    parseHTML() {
      return [
        {
          tag: `figure[data-${slug}]`,
          getAttrs: (el) => ({ url: el.getAttribute(`data-${slug}`) ?? '' }),
        },
      ];
    },

    renderHTML({ node }) {
      const url = String(node.attrs.url ?? '');
      return [
        'figure',
        { class: `embed embed--${slug}`, [`data-${slug}`]: url },
        [
          'iframe',
          {
            src: e.toSrc(url) ?? 'about:blank',
            loading: 'lazy', // only loads when the reader scrolls near it
            allowfullscreen: 'true',
            referrerpolicy: 'strict-origin-when-cross-origin',
            sandbox: 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox',
            ...e.iframe,
          },
        ],
        [
          'figcaption',
          ['a', { href: url, rel: 'noopener noreferrer nofollow' }, `Open in ${e.provider} ↗`],
        ],
      ];
    },

    markdownTokenizer: {
      name: e.name,
      level: 'block',
      start: (src: string) => src.indexOf(`[${e.markdownLabel}]`),
      tokenize: (src: string) => {
        const m = line.exec(src);
        return m?.[1] && e.toSrc(m[1]) ? { type: e.name, raw: m[0], url: m[1] } : undefined;
      },
    },

    parseMarkdown: (token) => ({ type: e.name, attrs: { url: String(token.url ?? '') } }),

    renderMarkdown: (node) => {
      const url = String(node.attrs?.url ?? '');
      return url ? `[${e.markdownLabel}](${url})` : '';
    },
  });
}
