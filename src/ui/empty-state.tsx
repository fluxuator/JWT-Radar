import { ReactNode } from 'react'

import { Icon } from './icon'
import { IconName } from './icons'

/** Shared empty state: one icon, a heading, a description and optional actions, centred. Popup and panel use it. */
export type EmptyTone = 'neutral' | 'active' | 'paused' | 'attention' | 'inactive'

export function EmptyState({
  icon,
  tone = 'neutral',
  title,
  description,
  lead,
  actions,
  hint,
}: {
  icon: IconName
  tone?: EmptyTone
  title: string
  description: string
  /** Optional content above the icon, for example a setup progress line. */
  lead?: ReactNode
  actions?: ReactNode
  /** Optional secondary text under the actions: plain text, or text with one inline link. */
  hint?: ReactNode
}) {
  const iconNode = <Icon name={icon} className={`empty-icon empty-icon-${tone}`} />

  return (
    <div className="empty-state" data-testid="empty-state">
      {lead}
      {tone === 'attention' || tone === 'inactive' ? (
        <span className={`empty-badge empty-badge-${tone}`}>{iconNode}</span>
      ) : (
        iconNode
      )}
      <p className="empty-title">{title}</p>
      <p className="empty-description">{description}</p>
      {actions !== undefined && <div className="empty-actions">{actions}</div>}
      {hint !== undefined && <div className="empty-hint">{hint}</div>}
    </div>
  )
}
