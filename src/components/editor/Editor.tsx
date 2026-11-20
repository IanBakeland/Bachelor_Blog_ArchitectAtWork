import type { Editor as TiptapEditor, JSONContent } from '@tiptap/core';
import DragHandle from '@tiptap/extension-drag-handle-react';
import { EditorContent, useEditor } from '@tiptap/react';
import { useRef, useState } from 'react';
import {
  IMAGE_ACCEPT,
  IMAGE_HINT,
  imageProblem,
  uploadError,
  uploadImage,
  uploadVideo,
  VIDEO_ACCEPT,
  VIDEO_HINT,
} from '../../lib/client/upload';
import { slugify } from '../../lib/slug';
import { IconButton } from '../ui/Button';
import { toast } from '../ui/Toast';
import { editorExtensions } from './editor-extensions';
import { TableMenu, TextBubbleMenu } from './Menus';
import './editor.css';

interface EditorProps {
  /** TipTap JSON (source of truth). */
  content: JSONContent;
  onChange?: (editor: TiptapEditor) => void;
  /** Used for the exported .md file name. */
  title?: string;
}

// Module constant on purpose: DragHandle re-registers its plugin whenever this object changes,
// and re-registering any plugin resets every plugin view (it closed the "/" menu on the first edit).
const DRAG_HANDLE_POSITION = { placement: 'left-start', strategy: 'absolute' } as const;

const looksLikeMarkdown = (text: string) =>
  /^(#{1,6} |[-*+] |\d+\. |> |```|- \[[ x]\] |\|.+\||!\[[^\]]*\]\()/m.test(text);

/** Notion-like editor. Mount with client:only="react" (needs the DOM). */
export default function Editor({ content, onChange, title }: EditorProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const mdInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<{ name: string; percent: number } | null>(null);
  const editorRef = useRef<TiptapEditor | null>(null);

  async function insertImages(files: File[], pos?: number) {
    const editor = editorRef.current;
    if (!editor) return;
    for (const file of files) {
      const problem = imageProblem(file);
      if (problem) {
        toast(problem.message, 'error', problem.link);
        continue;
      }
      setUploading({ name: file.name, percent: 0 });
      try {
        const { url } = await uploadImage(file, 'posts', (percent) =>
          setUploading({ name: file.name, percent }),
        );
        const figure = {
          type: 'figure',
          attrs: { src: url, alt: file.name.replace(/\.[^.]+$/, ''), width: 100 },
        };
        if (pos === undefined) editor.chain().focus().insertContent(figure).run();
        else editor.chain().focus().insertContentAt(pos, figure).run();
      } catch (err) {
        const [message, link] = uploadError(err);
        toast(message, 'error', link);
      } finally {
        setUploading(null);
      }
    }
  }

  async function insertVideo(file: File | undefined) {
    const editor = editorRef.current;
    if (!file || !editor) return;
    setUploading({ name: file.name, percent: 0 });
    try {
      const { url } = await uploadVideo(file, (percent) =>
        setUploading({ name: file.name, percent }),
      );
      editor
        .chain()
        .focus()
        .insertContent({ type: 'video', attrs: { src: url } })
        .run();
    } catch (err) {
      const [message, link] = uploadError(err);
      toast(message, 'error', link);
    } finally {
      setUploading(null);
    }
  }

  const editor = useEditor({
    extensions: editorExtensions({
      onImage: () => fileInput.current?.click(),
      onVideo: () => videoInput.current?.click(),
    }),
    content,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'prose editor-content',
        'aria-label': 'Post content',
        role: 'textbox',
        'aria-multiline': 'true',
      },
      handlePaste: (view, event) => {
        const files = [...(event.clipboardData?.files ?? [])].filter((f) =>
          f.type.startsWith('image/'),
        );
        if (files.length) {
          void insertImages(files);
          return true;
        }
        const html = event.clipboardData?.getData('text/html');
        const text = event.clipboardData?.getData('text/plain') ?? '';
        if (!html && looksLikeMarkdown(text) && !editorRef.current?.isActive('codeBlock')) {
          const json = editorRef.current?.markdown?.parse(text);
          if (json?.content) {
            editorRef.current?.chain().focus().insertContent(json.content).run();
            return true;
          }
        }
        return false;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = [...(event.dataTransfer?.files ?? [])].filter((f) =>
          f.type.startsWith('image/'),
        );
        if (!files.length) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void insertImages(files, pos);
        return true;
      },
    },
    onCreate: ({ editor: e }) => {
      editorRef.current = e;
    },
    onUpdate: ({ editor: e }) => onChange?.(e),
  });

  function exportMarkdown() {
    if (!editor) return;
    const blob = new Blob([editor.getMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${slugify(title ?? '') || 'post'}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importMarkdown(file: File | undefined) {
    if (!file || !editor) return;
    const json = editor.markdown?.parse(await file.text());
    if (json?.content) {
      editor.chain().focus('end').insertContent(json.content).run();
      toast(`Imported ${file.name}`);
    }
  }

  return (
    <div className="editor">
      <div className="editor__toolbar" role="toolbar" aria-label="Editor">
        <IconButton
          label="Undo"
          size="sm"
          disabled={!editor?.can().undo()}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          ↶
        </IconButton>
        <IconButton
          label="Redo"
          size="sm"
          disabled={!editor?.can().redo()}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          ↷
        </IconButton>
        <span className="editor__sep" />
        <button
          type="button"
          className="menu-btn"
          title={IMAGE_HINT}
          onClick={() => fileInput.current?.click()}
        >
          Image
        </button>
        <button
          type="button"
          className="menu-btn"
          title={VIDEO_HINT}
          onClick={() => videoInput.current?.click()}
        >
          Video
        </button>
        <button type="button" className="menu-btn" onClick={() => mdInput.current?.click()}>
          Import .md
        </button>
        <button type="button" className="menu-btn" onClick={exportMarkdown}>
          Export .md
        </button>
        {uploading && (
          <span className="editor__upload meta" role="status">
            Uploading {uploading.name}… {uploading.percent}%
            <progress max={100} value={uploading.percent} />
          </span>
        )}
      </div>

      {editor && (
        <>
          <DragHandle editor={editor} computePositionConfig={DRAG_HANDLE_POSITION}>
            <div className="drag-handle__grip" aria-hidden="true" title="Drag to move">
              ⠿
            </div>
          </DragHandle>
          <TextBubbleMenu editor={editor} />
          <TableMenu editor={editor} />
        </>
      )}
      <EditorContent editor={editor} />

      <input
        ref={fileInput}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          void insertImages([...(e.currentTarget.files ?? [])]);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={videoInput}
        type="file"
        accept={VIDEO_ACCEPT}
        hidden
        onChange={(e) => {
          void insertVideo(e.currentTarget.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={mdInput}
        type="file"
        accept=".md,.markdown,text/markdown"
        hidden
        onChange={(e) => {
          void importMarkdown(e.currentTarget.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
    </div>
  );
}
