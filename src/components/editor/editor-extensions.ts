import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { Markdown } from '@tiptap/markdown';
import { Placeholder } from '@tiptap/extensions';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { contentExtensions, lowlight } from '../../lib/content/extensions';
import { FIGMA, FigmaEmbed } from '../../lib/content/figma';
import { Figure } from '../../lib/content/figure';
import { VIMEO, VimeoEmbed } from '../../lib/content/vimeo';
import { CodeBlockView } from './CodeBlockView';
import { embedView } from './EmbedView';
import { FigureView } from './FigureView';
import { SlashCommand } from './slash-command';

/** Shared schema + editor-only behaviour. Node views replace the plain versions by name. */
export function editorExtensions(options: { onImage: () => void; onVideo: () => void }) {
  const FigureEditor = Figure.extend({ addNodeView: () => ReactNodeViewRenderer(FigureView) });
  const FigmaEditor = FigmaEmbed.extend({
    addNodeView: () => ReactNodeViewRenderer(embedView(FIGMA)),
  });
  const VimeoEditor = VimeoEmbed.extend({
    addNodeView: () => ReactNodeViewRenderer(embedView(VIMEO)),
  });
  const CodeBlockEditor = CodeBlockLowlight.extend({
    addNodeView: () => ReactNodeViewRenderer(CodeBlockView),
  }).configure({ lowlight, defaultLanguage: null });

  return [
    ...contentExtensions.map((ext) => {
      if (ext.name === 'figure') return FigureEditor;
      if (ext.name === 'figmaEmbed') return FigmaEditor;
      if (ext.name === 'vimeoEmbed') return VimeoEditor;
      if (ext.name === 'codeBlock') return CodeBlockEditor;
      return ext;
    }),
    Placeholder.configure({
      placeholder: ({ node }) =>
        node.type.name === 'heading' ? 'Heading' : "Type '/' for commands",
      includeChildren: false,
    }),
    Markdown,
    SlashCommand.configure({ onImage: options.onImage, onVideo: options.onVideo }),
  ];
}
