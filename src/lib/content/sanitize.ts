import type { JSONContent } from '@tiptap/core';

const SAFE_LINK = /^(https?:|mailto:|\/|#)/i;
const SAFE_IMAGE = /^https:\/\//i;

/**
 * Defence in depth before rendering stored JSON: drop links with unsafe
 * protocols (javascript:, data:, …) and images that aren't https.
 */
export function sanitizeDoc(node: JSONContent): JSONContent {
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
