import type { JSONContent } from '@tiptap/core';

/** Plain, lowercased text for search: title + excerpt + every text node (incl. captions, code, tables). */
export function toSearchText(doc: JSONContent, ...extra: string[]): string {
  const parts: string[] = [...extra];
  const walk = (node: JSONContent) => {
    if (node.text) parts.push(node.text);
    node.content?.forEach(walk);
  };
  walk(doc);
  return parts.join(' ').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Estimated reading time in minutes (~220 words per minute, at least 1). */
export const readingMinutes = (text: string): number =>
  Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220));
