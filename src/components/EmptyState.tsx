import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  secondary?: ReactNode;
};

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  secondary,
}: EmptyStateProps) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        {icon ?? 'あ'}
      </div>
      <h3>{title}</h3>
      {description && <p className="muted">{description}</p>}
      <div className="empty-actions">
        {actionLabel && actionTo && (
          <Link to={actionTo} className="btn btn-dark">
            {actionLabel}
          </Link>
        )}
        {actionLabel && onAction && (
          <button className="btn btn-dark" onClick={onAction}>
            {actionLabel}
          </button>
        )}
        {secondary}
      </div>
    </div>
  );
}
