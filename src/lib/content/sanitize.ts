import type { JSONContent } from '@tiptap/core';
import { figmaEmbedSrc } from './figma';

const SAFE_LINK = /^(https?:|mailto:|\/|#)/i;
const SAFE_IMAGE = /^https:\/\//i;

/**
 * Defence in depth before rendering stored JSON: drop links with unsafe
 * protocols (javascript:, data:, …), images/videos that aren't https, and embeds that aren't Figma links.
 */
export function sanitizeDoc(node: JSONContent): JSONContent {
  if (node.type === 'figmaEmbed' && !figmaEmbedSrc(String(node.attrs?.url ?? ''))) {
    return { type: 'paragraph' };
  }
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
