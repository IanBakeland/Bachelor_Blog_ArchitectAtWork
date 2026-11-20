import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { useId, useState } from 'react';
import { linkFromPaste, type LinkEmbed } from '../../lib/content/embed';

/** Link-embed block in the editor: paste a link, see a preview. Readers get the interactive frame. */
export function embedView(e: LinkEmbed) {
  return function EmbedView({ node, updateAttributes, selected, deleteNode }: ReactNodeViewProps) {
    const url = String(node.attrs.url ?? '');
    const src = e.toSrc(url);
    const inputId = useId();
    const [draft, setDraft] = useState(url);
    const [editing, setEditing] = useState(!src);
    const [error, setError] = useState<string | null>(null);

    function save() {
      const link = linkFromPaste(draft);
      if (!e.toSrc(link)) {
        setError(e.error);
        return;
      }
      updateAttributes({ url: link });
      setError(null);
      setEditing(false);
    }

    return (
      <NodeViewWrapper
        as="figure"
        className={`embed embed--${e.provider.toLowerCase()}${selected ? ' is-selected' : ''}`}
        contentEditable={false}
      >
        {editing || !src ? (
          <div className="embed__form">
            <label className="field__label" htmlFor={inputId}>
              {e.provider} link
            </label>
            <div className="embed__row">
              <input
                id={inputId}
                className="input"
                autoFocus
                value={draft}
                placeholder={e.placeholder}
                aria-invalid={Boolean(error)}
                onChange={(ev) => setDraft(ev.currentTarget.value)}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter') {
                    ev.preventDefault();
                    save();
                  }
                  if (ev.key === 'Escape' && src) setEditing(false);
                }}
              />
              <button type="button" className="btn btn--primary btn--sm" onClick={save}>
                Embed
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => deleteNode()}>
                Remove
              </button>
            </div>
            <p className={error ? 'field__error' : 'meta'}>{error ?? e.hint}</p>
          </div>
        ) : (
          <>
            {/* Preview only: clicks select the block. Readers can interact on the published post. */}
            <iframe src={src} title={`${e.provider} preview`} loading="lazy" tabIndex={-1} />
            {selected && (
              <div className="embed__tools">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => setEditing(true)}
                >
                  Change link
                </button>
              </div>
            )}
          </>
        )}
      </NodeViewWrapper>
    );
  };
}
