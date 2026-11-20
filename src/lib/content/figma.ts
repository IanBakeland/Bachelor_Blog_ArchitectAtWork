import { linkEmbedNode, type LinkEmbed } from './embed';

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

export const FIGMA: LinkEmbed = {
  name: 'figmaEmbed',
  provider: 'Figma',
  toSrc: figmaEmbedSrc,
  markdownLabel: 'View in Figma',
  iframe: { title: 'Figma design (interactive)' },
  placeholder: 'https://www.figma.com/design/…',
  hint: 'In Figma: Share → "Anyone with the link can view" → Copy link. Otherwise readers see a login screen.',
  error: 'Paste a figma.com link to a design, prototype, board or slides.',
};

export const FigmaEmbed = linkEmbedNode(FIGMA);
