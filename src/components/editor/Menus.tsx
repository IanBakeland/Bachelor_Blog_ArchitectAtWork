import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { BubbleMenu } from '@tiptap/react/menus';
import { useState, type ReactNode } from 'react';

function MenuButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="menu-btn"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function normaliseHref(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^(https?:|mailto:)/i.test(value)) return value;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
  return null;
}

/** Floating toolbar for inline marks and links on text selections. */
export function TextBubbleMenu({ editor }: { editor: Editor }) {
  const [linking, setLinking] = useState(false);
  const [href, setHref] = useState('');
  const [error, setError] = useState(false);

  /** Leave link mode with the caret after the selection, so the next keystroke doesn't replace the text. */
  const closeLink = () => {
    const end = editor.state.selection.to;
    // Synchronous focus (TipTap's focus() waits a frame, and keys typed in that frame are lost),
    // done before React unmounts the input so focus never falls back to <body>.
    editor.view.focus();
    editor.commands.setTextSelection(end);
    setLinking(false);
  };

  const applyLink = () => {
    if (!href.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      closeLink();
      return;
    }
    const url = normaliseHref(href);
    if (!url) return setError(true);
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    closeLink();
  };

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="textMenu"
      shouldShow={({ editor: e, state }) =>
        !state.selection.empty &&
        !e.isActive('codeBlock') &&
        !e.isActive('figure') &&
        !(state.selection instanceof NodeSelection) && // whole blocks (video, embeds…): no text marks
        e.isEditable
      }
      className="bubble-menu"
    >
      {linking ? (
        <form
          className="bubble-menu__link"
          onSubmit={(e) => {
            e.preventDefault();
            applyLink();
          }}
        >
          <input
            autoFocus
            className={`bubble-menu__input${error ? ' is-invalid' : ''}`}
            value={href}
            placeholder="https://…"
            aria-label="Link address"
            aria-invalid={error || undefined}
            onChange={(e) => {
              setHref(e.currentTarget.value);
              setError(false);
            }}
            onKeyDown={(e) => e.key === 'Escape' && closeLink()}
          />
          <button type="submit" className="menu-btn">
            Apply
          </button>
        </form>
      ) : (
        <>
          <MenuButton
            label="Bold"
            active={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <b>B</b>
          </MenuButton>
          <MenuButton
            label="Italic"
            active={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <i>I</i>
          </MenuButton>
          <MenuButton
            label="Underline"
            active={editor.isActive('underline')}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <u>U</u>
          </MenuButton>
          <MenuButton
            label="Strikethrough"
            active={editor.isActive('strike')}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <s>S</s>
          </MenuButton>
          <MenuButton
            label="Inline code"
            active={editor.isActive('code')}
            onClick={() => editor.chain().focus().toggleCode().run()}
          >
            <code>{'</>'}</code>
          </MenuButton>
          <MenuButton
            label="Link"
            active={editor.isActive('link')}
            onClick={() => {
              setHref(String(editor.getAttributes('link').href ?? ''));
              setLinking(true);
            }}
          >
            Link
          </MenuButton>
        </>
      )}
    </BubbleMenu>
  );
}

/** Row/column controls while the cursor is in a table. */
export function TableMenu({ editor }: { editor: Editor }) {
  const run = (fn: (c: ReturnType<Editor['chain']>) => ReturnType<Editor['chain']>) => () =>
    fn(editor.chain().focus()).run();
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="tableMenu"
      shouldShow={({ editor: e }) => e.isActive('table') && e.isEditable}
      options={{ placement: 'top' }}
      className="bubble-menu"
    >
      <MenuButton label="Add row above" onClick={run((c) => c.addRowBefore())}>
        ↑ Row
      </MenuButton>
      <MenuButton label="Add row below" onClick={run((c) => c.addRowAfter())}>
        ↓ Row
      </MenuButton>
      <MenuButton label="Add column left" onClick={run((c) => c.addColumnBefore())}>
        ← Col
      </MenuButton>
      <MenuButton label="Add column right" onClick={run((c) => c.addColumnAfter())}>
        → Col
      </MenuButton>
      <MenuButton label="Delete row" onClick={run((c) => c.deleteRow())}>
        − Row
      </MenuButton>
      <MenuButton label="Delete column" onClick={run((c) => c.deleteColumn())}>
        − Col
      </MenuButton>
      <MenuButton label="Toggle header row" onClick={run((c) => c.toggleHeaderRow())}>
        Header
      </MenuButton>
      <MenuButton label="Delete table" onClick={run((c) => c.deleteTable())}>
        Delete
      </MenuButton>
    </BubbleMenu>
  );
}
