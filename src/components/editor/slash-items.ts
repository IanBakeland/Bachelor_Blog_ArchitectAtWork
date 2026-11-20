import type { Editor, Range } from '@tiptap/core';
import { MAX_IMAGE_MB, MAX_VIDEO_MB } from '../../config/uploads';
import type { IconName } from '../ui/Icon';

export interface SlashItem {
  title: string;
  hint: string;
  keywords: string;
  icon?: IconName;
  run: (editor: Editor, range: Range) => void;
}

/** The "/" menu. `onImage`/`onVideo` open the file pickers (set by the Editor). */
export function slashItems(onImage: () => void, onVideo: () => void): SlashItem[] {
  const block = (editor: Editor, range: Range) => editor.chain().focus().deleteRange(range);
  return [
    {
      title: 'Text',
      hint: 'Plain paragraph',
      keywords: 'paragraph p',
      run: (e, r) => block(e, r).setParagraph().run(),
    },
    {
      title: 'Heading 1',
      hint: 'Big section title',
      keywords: 'h1 title',
      run: (e, r) => block(e, r).setHeading({ level: 1 }).run(),
    },
    {
      title: 'Heading 2',
      hint: 'Section title',
      keywords: 'h2 subtitle',
      run: (e, r) => block(e, r).setHeading({ level: 2 }).run(),
    },
    {
      title: 'Heading 3',
      hint: 'Small section title',
      keywords: 'h3',
      run: (e, r) => block(e, r).setHeading({ level: 3 }).run(),
    },
    {
      title: 'Bullet list',
      hint: 'Simple list',
      keywords: 'ul unordered',
      run: (e, r) => block(e, r).toggleBulletList().run(),
    },
    {
      title: 'Numbered list',
      hint: 'List with numbers',
      keywords: 'ol ordered',
      run: (e, r) => block(e, r).toggleOrderedList().run(),
    },
    {
      title: 'Checklist',
      hint: 'To-dos with checkboxes',
      keywords: 'todo task check',
      run: (e, r) => block(e, r).toggleTaskList().run(),
    },
    {
      title: 'Quote',
      hint: 'Highlight a quote',
      keywords: 'blockquote citation',
      run: (e, r) => block(e, r).toggleBlockquote().run(),
    },
    {
      title: 'Code block',
      hint: 'Code with highlighting',
      keywords: 'code pre snippet',
      run: (e, r) => block(e, r).toggleCodeBlock().run(),
    },
    {
      title: 'Table',
      hint: '3 × 3 with header',
      keywords: 'grid columns rows',
      run: (e, r) => block(e, r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    },
    {
      title: 'Image',
      hint: `Upload a picture (max ${MAX_IMAGE_MB} MB)`,
      keywords: 'photo picture figure img',
      run: (e, r) => (block(e, r).run(), onImage()),
    },
    {
      title: 'Video',
      hint: `Upload a video (max ${MAX_VIDEO_MB} MB)`,
      keywords: 'movie clip mp4 film recording',
      run: (e, r) => (block(e, r).run(), onVideo()),
    },
    {
      title: 'Vimeo',
      hint: 'Embed a Vimeo video (no size limit)',
      keywords: 'video embed movie film clip',
      run: (e, r) =>
        block(e, r)
          .insertContent({ type: 'vimeoEmbed', attrs: { url: '' } })
          .run(),
    },
    {
      title: 'Figma',
      hint: 'Embed a design, prototype or board',
      keywords: 'embed iframe prototype design board figjam',
      run: (e, r) =>
        block(e, r)
          .insertContent({ type: 'figmaEmbed', attrs: { url: '' } })
          .run(),
    },
    {
      title: 'Divider',
      hint: 'Horizontal line',
      keywords: 'hr rule separator',
      run: (e, r) => block(e, r).setHorizontalRule().run(),
    },
  ];
}

export function filterItems(items: SlashItem[], query: string): SlashItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((i) => `${i.title} ${i.keywords}`.toLowerCase().includes(q));
}
