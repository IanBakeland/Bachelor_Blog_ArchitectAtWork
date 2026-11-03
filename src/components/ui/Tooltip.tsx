import { cloneElement, useId, type ReactElement } from 'react';
import './misc.css';

/** Short hint on hover/focus. The child must be focusable (e.g. a button). */
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement<Record<string, unknown>>;
}) {
  const id = useId();
  return (
    <span className="tooltip">
      {cloneElement(children, { 'aria-describedby': id })}
      <span className="tooltip__bubble" role="tooltip" id={id}>
        {label}
      </span>
    </span>
  );
}
