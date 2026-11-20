// THE list of content extensions (schema). Used by the editor island, the
// server renderer and the Markdown converter, so all three agree.
// Editor-only behaviour (placeholder, slash menu, drag handle…) is added in the editor.
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import StarterKit from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';
import { FigmaEmbed } from './figma';
import { Figure } from './figure';
import { Video } from './video';
import { VimeoEmbed } from './vimeo';

/** Same highlighter in the editor and in published posts. */
export const lowlight = createLowlight(common);

export const contentExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    codeBlock: false, // replaced by CodeBlockLowlight
    link: {
      openOnClick: false,
      autolink: false, // keeps links non-inclusive: typing after a link stays plain text
      protocols: ['http', 'https', 'mailto'],
      HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: null },
    },
  }),
  CodeBlockLowlight.configure({ lowlight, defaultLanguage: null }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit.configure({ table: { resizable: false } }),
  Figure,
  FigmaEmbed,
  Video,
  VimeoEmbed,
];
