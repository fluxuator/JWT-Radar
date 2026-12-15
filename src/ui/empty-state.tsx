import { ReactNode } from 'react'

import { Icon } from './icon'
import { IconName } from './icons'

/** Shared empty state: one icon, a heading, a description and optional actions, centred. Popup and panel use it. */
export type EmptyTone = 'neutral' | 'active' | 'paused'

export function EmptyState({
  icon,
  tone = 'neutral',
  title,
  description,
  actions,
  hint,
}: {
  icon: IconName
  tone?: EmptyTone
  title: string
  description: string
  actions?: ReactNode
  /** Optional secondary text under the actions. Plain text only, no buttons. */
  hint?: string
}) {
  return (
    <div className="empty-state" data-testid="empty-state">
      <Icon name={icon} className={`empty-icon empty-icon-${tone}`} />
      <p className="empty-title">{title}</p>
      <p className="empty-description">{description}</p>
      {actions !== undefined && <div className="empty-actions">{actions}</div>}
      {hint !== undefined && <p className="empty-hint">{hint}</p>}
    </div>
  )
}
