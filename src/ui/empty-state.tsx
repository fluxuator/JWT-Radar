import { ComponentChildren } from 'preact'

import { Icon } from './icon'
import { IconName } from './icons'

export type EmptyVariant = 'popup' | 'panel'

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
  variant = 'popup',
  visual,
}: {
  icon: IconName
  tone?: EmptyTone
  title: string
  description: string
  /** Optional content above the icon, for example a setup progress line. */
  lead?: ComponentChildren
  actions?: ComponentChildren
  /** Optional secondary text under the actions: plain text, or text with one inline link. */
  hint?: ComponentChildren
  /** The DevTools panel layout: an 80px visual, centred in the available area. The popup keeps its own sizes. */
  variant?: EmptyVariant
  /** Panel only: a ready visual, such as the radar, instead of the icon in a circle. */
  visual?: ComponentChildren
}) {
  if (variant === 'panel') {
    return (
      <div className="empty-state is-panel" data-testid="empty-state">
        {visual !== undefined ? (
          <span className="empty-visual is-radar">{visual}</span>
        ) : (
          <span className={`empty-visual empty-visual-${tone}`}>
            <Icon name={icon} className="empty-visual-icon" />
          </span>
        )}
        <p className="empty-title">{title}</p>
        <p className="empty-description">{description}</p>
        {actions !== undefined && <div className="empty-actions">{actions}</div>}
        {hint !== undefined && <div className="empty-hint">{hint}</div>}
      </div>
    )
  }

  const iconNode = <Icon name={icon} className={`empty-icon empty-icon-${tone}`} />

  return (
    <div className="empty-state" data-testid="empty-state">
      {lead}
      {tone !== 'neutral' ? <span className={`empty-badge empty-badge-${tone}`}>{iconNode}</span> : iconNode}
      <p className="empty-title">{title}</p>
      <p className="empty-description">{description}</p>
      {actions !== undefined && <div className="empty-actions">{actions}</div>}
      {hint !== undefined && <div className="empty-hint">{hint}</div>}
    </div>
  )
}
