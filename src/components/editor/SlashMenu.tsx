import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import type { SlashItem } from './slash-items';

export interface SlashMenuHandle {
  onKeyDown: (event: KeyboardEvent) => boolean;
}

interface Props {
  items: SlashItem[];
  command: (item: SlashItem) => void;
}

/** Popup list for the "/" command. Keyboard: ↑ ↓ Enter, Esc closes (handled by Suggestion). */
export const SlashMenu = forwardRef<SlashMenuHandle, Props>(function SlashMenu(
  { items, command },
  ref,
) {
  const [active, setActive] = useState(0);
  useEffect(() => setActive(0), [items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: (event) => {
      if (event.key === 'ArrowDown') {
        setActive((a) => (a + 1) % Math.max(items.length, 1));
        return true;
      }
      if (event.key === 'ArrowUp') {
        setActive((a) => (a - 1 + items.length) % Math.max(items.length, 1));
        return true;
      }
      if (event.key === 'Enter') {
        const item = items[active];
        if (item) command(item);
        return Boolean(item);
      }
      return false;
    },
  }));

  return (
    <div className="slash-menu" role="listbox" aria-label="Insert block">
      {items.length === 0 && <p className="slash-menu__empty">No matching blocks</p>}
      {items.map((item, i) => (
        <button
          key={item.title}
          type="button"
          role="option"
          aria-selected={i === active}
          className="slash-menu__item"
          onMouseEnter={() => setActive(i)}
          onMouseDown={(e) => {
            e.preventDefault();
            command(item);
          }}
        >
          <span className="slash-menu__title">{item.title}</span>
          <span className="slash-menu__hint">{item.hint}</span>
        </button>
      ))}
    </div>
  );
});
