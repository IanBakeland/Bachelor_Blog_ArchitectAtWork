import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { useState } from 'react';
import { figmaEmbedSrc } from '../../lib/content/figma';

/** Figma block in the editor: paste a link, see a preview. Readers get the interactive frame. */
export function FigmaView({ node, updateAttributes, selected, deleteNode }: ReactNodeViewProps) {
  const url = String(node.attrs.url ?? '');
  const src = figmaEmbedSrc(url);
  const [draft, setDraft] = useState(url);
  const [editing, setEditing] = useState(!src);
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!figmaEmbedSrc(draft)) {
      setError('Paste a figma.com link to a design, prototype, board or slides.');
      return;
    }
    updateAttributes({ url: draft.trim() });
    setError(null);
    setEditing(false);
  }

  return (
    <NodeViewWrapper
      as="figure"
      className={`embed embed--figma${selected ? ' is-selected' : ''}`}
      contentEditable={false}
    >
      {editing || !src ? (
        <div className="embed__form">
          <label className="field__label" htmlFor="figma-link">
            Figma link
          </label>
          <div className="embed__row">
            <input
              id="figma-link"
              className="input"
              autoFocus
              value={draft}
              placeholder="https://www.figma.com/design/…"
              aria-invalid={Boolean(error)}
              onChange={(e) => setDraft(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  save();
                }
                if (e.key === 'Escape' && src) setEditing(false);
              }}
            />
            <button type="button" className="btn btn--primary btn--sm" onClick={save}>
              Embed
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => deleteNode()}>
              Remove
            </button>
          </div>
          <p className={error ? 'field__error' : 'meta'}>
            {error ??
              'In Figma: Share → "Anyone with the link can view" → Copy link. Otherwise readers see a login screen.'}
          </p>
        </div>
      ) : (
        <>
          {/* Preview only: clicks select the block. Readers can interact on the published post. */}
          <iframe src={src} title="Figma preview" loading="lazy" tabIndex={-1} />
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
}
