import { ReactNode } from 'react'

import { Icon } from './icon'
import { IconName } from './icons'

/**
 * A short result line with an icon and text, so the outcome never depends on colour. Shared by the popup (copy
 * result), the support card, the websites card and Settings. Pass a `key` when the line must replay its entrance.
 */
function FeedbackLine({ className, icon, children }: { className: string; icon: IconName; children: ReactNode }) {
  return (
    <span className={className}>
      <Icon name={icon} className="copy-status-icon" />
      <span>{children}</span>
    </span>
  )
}

export function SuccessStatus({ children }: { children: ReactNode }) {
  return (
    <FeedbackLine className="copy-status-ok" icon="check">
      {children}
    </FeedbackLine>
  )
}

export function ErrorStatus({ children }: { children: ReactNode }) {
  return (
    <FeedbackLine className="copy-status-error" icon="alertCircle">
      {children}
    </FeedbackLine>
  )
}
