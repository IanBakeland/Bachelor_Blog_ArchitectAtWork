// Server-side rendering of stored TipTap JSON. No DOM, no editor instance.
import type { JSONContent } from '@tiptap/core';
import { renderToHTMLString } from '@tiptap/static-renderer/pm/html-string';
import { toHtml as hastToHtml } from 'hast-util-to-html';
import { contentExtensions, lowlight } from './extensions';
import { sanitizeDoc } from './sanitize';

const escapeAttr = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function highlight(code: string, language: string | null): string {
  if (language && lowlight.registered(language))
    return hastToHtml(lowlight.highlight(language, code));
  return hastToHtml(lowlight.highlightAuto(code));
}

/** TipTap JSON → HTML for published posts (code highlighted like in the editor). */
export function toHtml(doc: JSONContent): string {
  const html = renderToHTMLString({
    extensions: contentExtensions,
    content: sanitizeDoc(doc),
    options: {
      nodeMapping: {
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
