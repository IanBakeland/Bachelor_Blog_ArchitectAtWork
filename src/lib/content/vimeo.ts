import { linkEmbedNode, type LinkEmbed } from './embed';

// Vimeo embed block. Stores the normal Vimeo link; the player URL is derived from it.
// Unlisted videos carry a hash (vimeo.com/<id>/<hash> or ?h=<hash>) that the player needs.
// Player format: https://developer.vimeo.com/player/sdk/embed
const PAGE =
  /^https:\/\/(?:www\.)?vimeo\.com\/(?:channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d{6,12})(?:\/([0-9a-f]{6,20}))?\/?(?:[?#]\S*)?$/i;
const PLAYER = /^https:\/\/player\.vimeo\.com\/video\/(\d{6,12})\/?(?:\?(\S*))?$/;
const HASH = /^[0-9a-f]{6,20}$/i;

/** The player.vimeo.com iframe URL for a Vimeo link, or null when it isn't a Vimeo video link. */
export function vimeoEmbedSrc(link: string): string | null {
  const t = link.trim();
  const page = PAGE.exec(t);
  const player = page ? null : PLAYER.exec(t);
  const id = page?.[1] ?? player?.[1];
  if (!id) return null;
  const hash = page ? page[2] : new URLSearchParams(player?.[2] ?? '').get('h');
  const params = new URLSearchParams();
  if (hash && HASH.test(hash)) params.set('h', hash);
  params.set('dnt', '1'); // no Vimeo tracking cookies for readers
  return `https://player.vimeo.com/video/${id}?${params}`;
}

export const VIMEO: LinkEmbed = {
  name: 'vimeoEmbed',
  provider: 'Vimeo',
  toSrc: vimeoEmbedSrc,
  markdownLabel: 'Watch on Vimeo',
  iframe: { title: 'Vimeo video', allow: 'autoplay; fullscreen; picture-in-picture' },
  placeholder: 'https://vimeo.com/123456789',
  hint: 'In Vimeo: Share → Copy link. The video must be Public or Unlisted, otherwise readers see an error.',
  error: 'Paste a vimeo.com link to a video.',
};

export const VimeoEmbed = linkEmbedNode(VIMEO);
