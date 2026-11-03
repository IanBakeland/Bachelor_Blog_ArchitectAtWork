// TipTap JSON ⇄ Markdown with the official @tiptap/markdown manager (no editor needed).
import type { JSONContent } from '@tiptap/core';
import { MarkdownManager } from '@tiptap/markdown';
import { contentExtensions } from './extensions';

let manager: MarkdownManager | undefined;
const md = () => (manager ??= new MarkdownManager({ extensions: contentExtensions }));

export function toMarkdown(doc: JSONContent): string {
  return md().serialize(doc).trim() + '\n';
}

export function fromMarkdown(markdown: string): JSONContent {
  return md().parse(markdown);
}
