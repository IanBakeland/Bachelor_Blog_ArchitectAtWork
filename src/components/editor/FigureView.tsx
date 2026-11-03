import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { useRef, type PointerEvent } from 'react';
import { FIGURE_WIDTHS } from '../../lib/content/figure';

/** Image block in the editor: drag the corner to resize (snaps to 25/50/75/100%), edit caption and alt text. */
export function FigureView({ node, updateAttributes, selected }: ReactNodeViewProps) {
  const ref = useRef<HTMLElement>(null);
  const width = Number(node.attrs.width) || 100;

  function startResize(e: PointerEvent<HTMLButtonElement>) {
    e.preventDefault();
    const figure = ref.current;
    const column = figure?.parentElement;
    if (!figure || !column) return;
    const left = figure.getBoundingClientRect().left;
    const full = column.getBoundingClientRect().width;
    const move = (ev: globalThis.PointerEvent) => {
      const pct = ((ev.clientX - left) / full) * 100;
      const snapped = FIGURE_WIDTHS.reduce(
        (best, w) => (Math.abs(w - pct) < Math.abs(best - pct) ? w : best),
        100,
      );
      if (snapped !== Number(node.attrs.width)) updateAttributes({ width: snapped });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  return (
    <NodeViewWrapper
      as="figure"
      ref={ref}
      className={`figure${selected ? ' is-selected' : ''}`}
      data-width={width}
    >
      <div className="figure__media" contentEditable={false}>
        <img
          src={String(node.attrs.src ?? '')}
          alt={String(node.attrs.alt ?? '')}
          draggable={false}
        />
        <button
          type="button"
          className="figure__resize"
          aria-label={`Resize image (now ${width}%)`}
          onPointerDown={startResize}
          onKeyDown={(e) => {
            const i = FIGURE_WIDTHS.indexOf(width as (typeof FIGURE_WIDTHS)[number]);
            if (e.key === 'ArrowLeft' && i > 0) updateAttributes({ width: FIGURE_WIDTHS[i - 1] });
            if (e.key === 'ArrowRight' && i < FIGURE_WIDTHS.length - 1)
              updateAttributes({ width: FIGURE_WIDTHS[i + 1] });
          }}
        />
        {selected && (
          <div className="figure__tools">
            <span className="meta">{width}%</span>
            <input
              className="figure__alt"
              value={String(node.attrs.alt ?? '')}
              placeholder="Alt text (describe the image)"
              aria-label="Alt text"
              onChange={(e) => updateAttributes({ alt: e.currentTarget.value })}
            />
          </div>
        )}
      </div>
      <NodeViewContent<'figcaption'>
        as="figcaption"
        className="figure__caption"
        data-placeholder="Add a caption"
      />
    </NodeViewWrapper>
  );
}
