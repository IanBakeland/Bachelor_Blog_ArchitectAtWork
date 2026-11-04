// Pure Notion → platform mapping (approved mapping: docs/notion-migration.md). No I/O here.
import type { Category } from '../../src/config/categories';
import type { TaskStatus } from '../../src/config/statuses';

/** Notion user id → team key (confirmed by the team on 2026-11-04). */
export const NOTION_PEOPLE: Record<string, 'ian' | 'luna' | 'indi'> = {
  '973f91d4-9890-4e80-aff5-a36c23e2c5c9': 'ian',
  'c278097e-b664-4017-aa1b-29df47e8077f': 'luna',
  '105d872b-594c-813a-8aae-0002eabb5cd4': 'indi',
};

export const POST_CATEGORY: Record<string, Category> = {
  UX: 'ux',
  VD: 'design',
  CODE: 'development',
};
export const TASK_CATEGORY: Record<string, Category> = { Design: 'design', Code: 'development' };
export const TASK_STATUS: Record<string, TaskStatus> = {
  'Not started': 'not_started',
  'In progress': 'in_progress',
  Done: 'done',
};

/** Per-post decisions approved at the 6.2 checkpoint (see docs/notion-migration.md). */
export const POST_OVERRIDES: Record<
  string,
  { category?: Category; status?: 'draft'; author?: 'ian' }
> = {
  // UX + CODE in Notion; one category only → Development (the post is about the prototype).
  '4082636035db80849684fb67832b2da3': { category: 'development' },
  // Kick-off: no author, only the brief PDF → draft, author Ian, category UX.
  '4072636035db8139babfd64774ce2b34': { category: 'ux', status: 'draft', author: 'ian' },
};

const stripTags = (s: string) => s.replace(/<\/?[bi]>/g, '');

/** Notion inline HTML → Markdown marks; headings lose their (redundant) bold. */
export function inlineToMarkdown(line: string): string {
  if (/^#{1,6}\s/.test(line)) return stripTags(line);
  return line.replace(/<b>(.*?)<\/b>/g, '**$1**').replace(/<i>(.*?)<\/i>/g, '*$1*');
}

export function cleanTitle(s: string): string {
  return stripTags(s)
    .replace(/\\([_*\\[\]])/g, '$1')
    .trim();
}

/** "<p>\nText\n</p>" → "Text". */
export function cleanNotes(s: string): string {
  return s.replace(/<\/?p>/g, '').trim();
}

export interface FileRef {
  kind: 'image' | 'video' | 'pdf' | 'figma';
  /** notion-file-block:// reference or (for figma) the Notion block URL. */
  ref: string;
}

/**
 * Notion-flavoured Markdown → CommonMark the 4.1 pipeline understands.
 * `resolve` maps a Notion file to its re-uploaded URL (or null when it isn't uploaded).
 */
export function notionToMarkdown(
  notion: string,
  pageUrl: string,
  resolve: (file: FileRef, alt: string) => string | null,
): string {
  let lastHeading = '';
  const out: string[] = [];
  for (const raw of notion.split('\n')) {
    const line = raw.trimEnd();
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading?.[1]) lastHeading = stripTags(heading[1]);
    const tag =
      /^<(image|video|pdf|unknown)\s+(?:source|url)="([^"]+)"(?:\s+alt="([^"]*)")?\s*\/>$/.exec(
        line,
      );
    if (line === '<p />') continue;
    if (!tag) {
      out.push(inlineToMarkdown(line));
      continue;
    }
    const [, kind, ref = '', alt] = tag;
    if (kind === 'image') {
      const url = resolve({ kind: 'image', ref }, lastHeading);
      out.push(
        url ? `![${lastHeading}](${url})` : `Image: [see the original Notion page](${pageUrl})`,
      );
    } else if (kind === 'pdf') {
      const url = resolve({ kind: 'pdf', ref }, '');
      out.push(`[Download the briefing (PDF)](${url ?? pageUrl})`);
    } else if (kind === 'video') {
      out.push(`Video: [see the original Notion page](${pageUrl})`);
    } else {
      out.push(
        `${alt === 'figma' ? 'Figma embed' : 'Embed'}: [see the original Notion page](${ref})`,
      );
    }
  }
  return (
    out
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim() + '\n'
  );
}

/** First sentence of the first prose paragraph in the Notion text (≤ 300 chars), or ''. */
export function excerptFrom(notion: string): string {
  const first = notion
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !/^(#|<|- |\d+\.\s)/.test(l));
  if (!first) return '';
  const sentence = stripTags(first).split(/(?<=[.!?])\s/)[0] ?? '';
  return sentence.length > 300 ? `${sentence.slice(0, 299).trimEnd()}…` : sentence;
}

/** 'YYYY-MM-DD' → noon UTC, so the calendar day is the same in Brussels. */
export function dayToDate(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}
