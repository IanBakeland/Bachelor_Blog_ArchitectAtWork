import type { JSONContent } from '@tiptap/core';
import { FIGMA } from './figma';
import { VIMEO } from './vimeo';

const SAFE_LINK = /^(https?:|mailto:|\/|#)/i;
const SAFE_IMAGE = /^https:\/\//i;

/**
 * Defence in depth before rendering stored JSON: drop links with unsafe
 * protocols (javascript:, data:, …), images/videos that aren't https, and embeds whose link isn't accepted (Figma, Vimeo).
 */
export function sanitizeDoc(node: JSONContent): JSONContent {
  for (const embed of [FIGMA, VIMEO])
    if (node.type === embed.name && !embed.toSrc(String(node.attrs?.url ?? '')))
      return { type: 'paragraph' };
  if (node.type === 'video' && !SAFE_IMAGE.test(String(node.attrs?.src ?? ''))) {
    return { type: 'paragraph' };
  }
  if (node.type === 'figure' && !SAFE_IMAGE.test(String(node.attrs?.src ?? ''))) {
    return { type: 'paragraph', content: node.content ?? [] };
  }
  const marks = node.marks?.filter(
    (m) => m.type !== 'link' || SAFE_LINK.test(String(m.attrs?.href ?? '').trim()),
  );
  return {
    ...node,
    ...(node.marks ? { marks } : {}),
    ...(node.content ? { content: node.content.map(sanitizeDoc) } : {}),
  };
}
