import { formatDuration } from '../../lib/time/duration';

export interface BarItem {
  key: string;
  label: string;
  minutes: number;
  /** CSS colour (a token var). */
  color: string;
}

/** Horizontal bars with the value as text: readable without colour, no legend needed. */
export function BarList({ items, label }: { items: BarItem[]; label: string }) {
  const max = Math.max(1, ...items.map((i) => i.minutes));
  const total = items.reduce((s, i) => s + i.minutes, 0);
  return (
    <ul className="bar-list" aria-label={label}>
      {items.map((i) => (
        <li key={i.key} className="bar-list__row">
          <span className="bar-list__label">{i.label}</span>
          <span className="bar-list__track" aria-hidden="true">
            <span
              className="bar-list__bar"
              style={{ inlineSize: `${(i.minutes / max) * 100}%`, background: i.color }}
            />
          </span>
          <span className="bar-list__value">
            {formatDuration(i.minutes)}
            {total > 0 && (
              <span className="bar-list__pct"> {Math.round((i.minutes / total) * 100)}%</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
