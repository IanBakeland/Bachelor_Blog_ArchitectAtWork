import { describe, expect, it } from 'vitest';
import {
  cleanNotes,
  cleanTitle,
  dayToDate,
  excerptFrom,
  notionToMarkdown,
} from '../../scripts/lib/notion';
import { fromMarkdown } from '../../src/lib/content/markdown';
import { isValidDoc } from '../../src/lib/content/validate';

const PAGE = 'https://app.notion.com/p/abc';
const IMG = 'notion-file-block://x/y?space_id=s&name=image.png';

describe('Notion → Markdown', () => {
  const notion = [
    '# <b>His journey</b>',
    '',
    `<image source="${IMG}" />`,
    '',
    '- <b>38</b>, interior architect, <i>Ghent</i>',
    '<p />',
    '<video source="notion-file-block://v?name=a.mov" />',
    '<unknown url="https://app.notion.com/p/abc#f1" alt="figma" />',
  ].join('\n');
  const md = notionToMarkdown(notion, PAGE, (f) => (f.ref === IMG ? 'https://blob/i.png' : null));

  it('maps marks, files and embeds', () => {
    expect(md).toBe(
      [
        '# His journey',
        '',
        '![His journey](https://blob/i.png)',
        '',
        '- **38**, interior architect, *Ghent*',
        `Video: [see the original Notion page](${PAGE})`,
        'Figma embed: [see the original Notion page](https://app.notion.com/p/abc#f1)',
        '',
      ].join('\n'),
    );
  });

  it('produces a valid TipTap document with a figure', () => {
    const doc = fromMarkdown(md);
    expect(isValidDoc(doc)).toBe(true);
    expect(JSON.stringify(doc)).toContain('"type":"figure"');
  });

  it('links a PDF to its upload, falling back to the Notion page', () => {
    const pdf = '<pdf source="notion-file-block://p?name=a.pdf" />';
    expect(notionToMarkdown(pdf, PAGE, () => 'https://blob/a.pdf')).toContain(
      '(https://blob/a.pdf)',
    );
    expect(notionToMarkdown(pdf, PAGE, () => null)).toContain(`(${PAGE})`);
  });
});

describe('Notion fields', () => {
  it('cleans titles and notes', () => {
    expect(cleanTitle('<b>Who is involved?</b>')).toBe('Who is involved?');
    expect(cleanTitle('BAP\\_TeamNR\\_x.zip')).toBe('BAP_TeamNR_x.zip');
    expect(cleanNotes('<p>\nClaude helped. \n</p>')).toBe('Claude helped.');
  });

  it('takes the first prose sentence as excerpt', () => {
    expect(excerptFrom('# Title\n\nFirst one. Second one.')).toBe('First one.');
    expect(excerptFrom('<pdf source="x" />\n\n<p />')).toBe('');
  });

  it('keeps the calendar day in Brussels', () => {
    expect(dayToDate('2026-10-28').toISOString()).toBe('2026-10-28T12:00:00.000Z');
  });
});
