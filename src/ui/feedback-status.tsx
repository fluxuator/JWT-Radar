import { ComponentChildren } from 'preact'

import { Icon } from './icon'
import { IconName } from './icons'

/**
 * A short result line with an icon and text, so the outcome never depends on colour. Shared by the popup (copy
 * result), the support card, the websites card and Settings. Pass a `key` when the line must replay its entrance.
 */
function FeedbackLine({
  className,
  icon,
  children,
}: {
  className: string
  icon: IconName
  children: ComponentChildren
}) {
  return (
    <span className={className}>
      <Icon name={icon} className="copy-status-icon" />
      <span>{children}</span>
    </span>
  )
}

export function SuccessStatus({ children, icon = 'check' }: { children: ComponentChildren; icon?: IconName }) {
  return (
    <FeedbackLine className="copy-status-ok" icon={icon}>
      {children}
    </FeedbackLine>
  )
}

export function ErrorStatus({ children }: { children: ComponentChildren }) {
  return (
    <FeedbackLine className="copy-status-error" icon="alertCircle">
      {children}
    </FeedbackLine>
  )
}
