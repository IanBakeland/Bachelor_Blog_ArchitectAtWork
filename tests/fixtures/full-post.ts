import type { JSONContent } from '@tiptap/core';

const t = (text: string, marks?: JSONContent['marks']): JSONContent => ({
  type: 'text',
  text,
  ...(marks ? { marks } : {}),
});
const p = (...content: JSONContent[]): JSONContent => ({ type: 'paragraph', content });
const li = (...content: JSONContent[]): JSONContent => ({ type: 'listItem', content });
const cell = (type: 'tableHeader' | 'tableCell', text: string): JSONContent => ({
  type,
  attrs: { colspan: 1, rowspan: 1, colwidth: null },
  content: [p(t(text))],
});

/** One document with every block and mark the editor supports (AGENTS.md §7). */
export const fullPost: JSONContent = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [t('Stakeholder analysis')] },
    p(
      t('Plain, '),
      t('bold', [{ type: 'bold' }]),
      t(', '),
      t('italic', [{ type: 'italic' }]),
      t(', '),
      t('underline', [{ type: 'underline' }]),
      t(', '),
      t('strike', [{ type: 'strike' }]),
      t(', '),
      t('inline code', [{ type: 'code' }]),
      t(' and a '),
      t('link', [{ type: 'link', attrs: { href: 'https://architectatwork.be' } }]),
      t('.'),
    ),
    { type: 'heading', attrs: { level: 2 }, content: [t('Lists')] },
    {
      type: 'bulletList',
      content: [
        li(p(t('Visitors')), { type: 'bulletList', content: [li(p(t('Architects')))] }),
        li(p(t('Exhibitors'))),
      ],
    },
    {
      type: 'orderedList',
      attrs: { start: 1 },
      content: [li(p(t('Map'))), li(p(t('Prioritise')))],
    },
    {
      type: 'taskList',
      content: [
        { type: 'taskItem', attrs: { checked: true }, content: [p(t('Send questions'))] },
        { type: 'taskItem', attrs: { checked: false }, content: [p(t('Plan interviews'))] },
      ],
    },
    { type: 'heading', attrs: { level: 3 }, content: [t('Quote and code')] },
    { type: 'blockquote', content: [p(t('The closer to the centre, the more influence.'))] },
    {
      type: 'codeBlock',
      attrs: { language: 'ts' },
      content: [t('const pinch = distance(thumb, index) < 0.04;')],
    },
    {
      type: 'table',
      content: [
        { type: 'tableRow', content: [cell('tableHeader', 'Topic'), cell('tableHeader', 'Owner')] },
        { type: 'tableRow', content: [cell('tableCell', 'Space'), cell('tableCell', 'Luna')] },
      ],
    },
    { type: 'horizontalRule' },
    {
      type: 'figure',
      attrs: {
        src: 'https://example.public.blob.vercel-storage.com/posts/map.png',
        alt: 'Stakeholder map',
        width: 100,
      },
      content: [t('Three rings of stakeholders')],
    },
    p(t('Line one'), { type: 'hardBreak' }, t('line two')),
  ],
};
