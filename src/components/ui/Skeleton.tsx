import type { CSSProperties } from 'react';
import './misc.css';

/** Loading placeholder. Width/height take any CSS length. */
export function Skeleton({ width = '100%', height = '1em' }: { width?: string; height?: string }) {
  return (
    <span
      className="skeleton"
      aria-hidden="true"
      style={{ '--sk-w': width, '--sk-h': height } as CSSProperties}
    />
  );
}
