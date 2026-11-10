import type { CSSProperties } from 'react';
import { categoryLabel, type Category } from '../../config/categories';
import { statusLabel, type TaskStatus } from '../../config/statuses';
import type { TagColor } from '../../config/site';
import { Icon } from './Icon';
import './badges.css';

export function CategoryBadge({ category }: { category?: Category }) {
  if (!category) return null;
  return (
    <span className={`category-badge category-badge--${category}`}>{categoryLabel(category)}</span>
  );
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`status-badge status-badge--${status}`}>{statusLabel(status)}</span>;
}

interface TagChipProps {
  name: string;
  color?: TagColor;
  /** When set, shows a remove button (keyboard accessible). */
  onRemove?: () => void;
}

export function TagChip({ name, color = 'stone', onRemove }: TagChipProps) {
  const style = {
    '--tag-bg': `var(--tag-${color})`,
    '--tag-ink': `var(--tag-${color}-ink)`,
  } as CSSProperties;
  return (
    <span className="tag-chip" style={style}>
      {name}
      {onRemove && (
        <button
          type="button"
          className="tag-chip__remove"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
        >
          <Icon name="x" />
        </button>
      )}
    </span>
  );
}
