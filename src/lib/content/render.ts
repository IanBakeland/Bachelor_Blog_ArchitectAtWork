// Server-side rendering of stored TipTap JSON. No DOM, no editor instance.
import type { JSONContent } from '@tiptap/core';
import { renderToHTMLString } from '@tiptap/static-renderer/pm/html-string';
import { toHtml as hastToHtml } from 'hast-util-to-html';
import { contentExtensions, lowlight } from './extensions';
import { sanitizeDoc } from './sanitize';
import { headings } from './toc';

const escapeAttr = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function highlight(code: string, language: string | null): string {
  if (language && lowlight.registered(language))
    return hastToHtml(lowlight.highlight(language, code));
  return hastToHtml(lowlight.highlightAuto(code));
}

/** TipTap JSON → HTML for published posts (code highlighted like in the editor). */
export function toHtml(doc: JSONContent): string {
  const clean = sanitizeDoc(doc);
  const ids = headings(clean).map((h) => h.id); // same order as rendering
  let next = 0;
  const html = renderToHTMLString({
    extensions: contentExtensions,
    content: clean,
    options: {
      nodeMapping: {
        // Headings get stable ids so the table of contents and #links work.
        heading: ({ node, children }) => {
          const level = Math.min(Math.max(Number(node.attrs.level) || 2, 1), 3);
          const id = ids[next++] ?? '';
          return `<h${level} id="${escapeAttr(id)}">${Array.isArray(children) ? children.join('') : (children ?? '')}</h${level}>`;
        },
        // Syntax highlighting is an editor plugin, so it doesn't run here: do it explicitly.
        codeBlock: ({ node }) => {
          const language = (node.attrs.language as string | null) ?? null;
          const cls = language ? ` class="language-${escapeAttr(language)}"` : '';
          return `<pre><code${cls}>${highlight(node.textContent, language)}</code></pre>`;
        },
      },
    },
  });
  // Published checklists are read-only.
  return html.replaceAll('<input type="checkbox"', '<input type="checkbox" disabled');
}
