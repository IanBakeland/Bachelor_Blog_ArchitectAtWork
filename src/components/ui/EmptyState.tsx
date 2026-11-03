import type { ReactNode } from 'react';
import './misc.css';

interface EmptyStateProps {
  title: string;
  children?: ReactNode;
  /** Usually a Button: the obvious next step. */
  action?: ReactNode;
}

export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <h3 className="empty-state__title">{title}</h3>
      {children && <p className="empty-state__text">{children}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
