import type { ReactNode } from 'react';
import './misc.css';

interface Item {
  value: string;
  label: ReactNode;
  /** Link mode: view state lives in the URL (?view=…), so the back button works. */
  href?: string;
}

interface SegmentedControlProps {
  label: string;
  items: Item[];
  value: string;
  /** Button mode, for client-only state. Ignored for items with href. */
  onChange?: (value: string) => void;
}

export function SegmentedControl({ label, items, value, onChange }: SegmentedControlProps) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {items.map((item) =>
        item.href ? (
          <a
            key={item.value}
            href={item.href}
            className="segmented__item"
            aria-current={item.value === value ? 'page' : undefined}
          >
            {item.label}
          </a>
        ) : (
          <button
            key={item.value}
            type="button"
            className="segmented__item"
            aria-pressed={item.value === value}
            onClick={() => onChange?.(item.value)}
          >
            {item.label}
          </button>
        ),
      )}
    </div>
  );
}
