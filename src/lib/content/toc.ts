import type { JSONContent } from '@tiptap/core';
import { slugify } from '../slug';

export interface TocEntry {
  level: number;
  text: string;
  id: string;
}

const textOf = (node: JSONContent): string =>
  (node.text ?? '') + (node.content ?? []).map(textOf).join('');

/** Headings in document order with unique, readable ids ("how-it-works", "how-it-works-2"). */
export function headings(doc: JSONContent): TocEntry[] {
  const seen = new Map<string, number>();
  const out: TocEntry[] = [];
  const walk = (node: JSONContent) => {
    if (node.type === 'heading') {
      const text = textOf(node).trim();
      const base = slugify(text) || 'section';
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      out.push({
        level: Number(node.attrs?.level ?? 2),
        text,
        id: n === 1 ? base : `${base}-${n}`,
      });
      return;
    }
    node.content?.forEach(walk);
  };
  walk(doc);
  return out;
}

/** A table of contents is worth showing from 3 section headings (H2/H3) on. */
export function tableOfContents(doc: JSONContent): TocEntry[] {
  const list = headings(doc).filter((h) => h.level >= 2);
  return list.length >= 3 ? list : [];
}
