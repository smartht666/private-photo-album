import React from 'react'
import { Link } from 'react-router-dom'

export interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description: string
  actionLabel?: string
  actionTo?: string
  onAction?: () => void
  secondaryLabel?: string
  secondaryTo?: string
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  secondaryLabel,
  secondaryTo,
}) => {
  return (
    <section className="empty-state" aria-label={title}>
      {icon && <div className="empty-state__icon">{icon}</div>}
      <h2 className="empty-state__title">{title}</h2>
      <p className="empty-state__desc">{description}</p>
      <div className="empty-state__actions">
        {actionLabel && actionTo && (
          <Link to={actionTo} className="btn btn--primary">
            {actionLabel}
          </Link>
        )}
        {actionLabel && !actionTo && onAction && (
          <button type="button" className="btn btn--primary" onClick={onAction}>
            {actionLabel}
          </button>
        )}
        {secondaryLabel && secondaryTo && (
          <Link to={secondaryTo} className="btn btn--ghost">
            {secondaryLabel}
          </Link>
        )}
      </div>
    </section>
  )
}
