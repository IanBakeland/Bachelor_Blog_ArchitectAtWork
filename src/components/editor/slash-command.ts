import { computePosition, flip, offset, shift } from '@floating-ui/dom';
import { Extension } from '@tiptap/core';
import { ReactRenderer } from '@tiptap/react';
import Suggestion from '@tiptap/suggestion';
import { filterItems, slashItems, type SlashItem } from './slash-items';
import { SlashMenu, type SlashMenuHandle } from './SlashMenu';

/** "/" opens a filterable block menu (built on @tiptap/suggestion). */
export const SlashCommand = Extension.create<{ onImage: () => void; onVideo: () => void }>({
  name: 'slashCommand',

  addOptions() {
    return { onImage: () => undefined, onVideo: () => undefined };
  },

  addProseMirrorPlugins() {
    const all = slashItems(
      () => this.options.onImage(),
      () => this.options.onVideo(),
    );
    return [
      Suggestion<SlashItem, SlashItem>({
        editor: this.editor,
        char: '/',
        startOfLine: false,
        allowSpaces: false,
        items: ({ query }) => filterItems(all, query),
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => {
          let renderer:
            | ReactRenderer<
                SlashMenuHandle,
                { items: SlashItem[]; command: (i: SlashItem) => void }
              >
            | undefined;
          let anchor: (() => DOMRect | null) | null | undefined;

          const place = async () => {
            const rect = anchor?.();
            const el = renderer?.element as HTMLElement | undefined;
            if (!rect || !el) return;
            const { x, y } = await computePosition({ getBoundingClientRect: () => rect }, el, {
              placement: 'bottom-start',
              strategy: 'fixed',
              middleware: [offset(6), flip(), shift({ padding: 8 })],
            });
            Object.assign(el.style, { position: 'fixed', left: `${x}px`, top: `${y}px` });
          };

          return {
            onStart: (props) => {
              anchor = props.clientRect;
              renderer = new ReactRenderer(SlashMenu, {
                props: { items: props.items, command: props.command },
                editor: props.editor,
              });
              document.body.appendChild(renderer.element);
              void place();
            },
            onUpdate: (props) => {
              anchor = props.clientRect;
              renderer?.updateProps({ items: props.items, command: props.command });
              void place();
            },
            onKeyDown: ({ event }) => {
              if (event.key === 'Escape') {
                renderer?.destroy();
                renderer?.element.remove();
                renderer = undefined;
                return true;
              }
              return renderer?.ref?.onKeyDown(event) ?? false;
            },
            onExit: () => {
              renderer?.destroy();
              renderer?.element.remove();
              renderer = undefined;
            },
          };
        },
      }),
    ];
  },
});
