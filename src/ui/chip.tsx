import { Icon, IconName, StatusBadge } from '@fluxuator/plugwright/ui'

import { ExpiryStatus, ExpiryView } from '../lib/token-view'

import styles from './chip.module.scss'

export { InfoChip, StatusBadge, type BadgeTone } from '@fluxuator/plugwright/ui'

export const EXPIRY_ICON: Record<ExpiryStatus, IconName> = {
  normal: 'clock',
  expiring: 'triangle',
  expired: 'circleX',
  pending: 'clock',
  none: 'clock',
  invalid: 'circleX',
}

type BadgeTone = 'neutral' | 'success' | 'warning' | 'error'

const EXPIRY_TONE: Record<ExpiryStatus, BadgeTone> = {
  normal: 'neutral',
  pending: 'neutral',
  none: 'neutral',
  expiring: 'warning',
  expired: 'error',
  invalid: 'error',
}

interface ExpiryChipProps {
  view: ExpiryView
  plain?: boolean
}

/**
 * Expiry status. A badge in the DevTools panel. In plain mode it is metadata for a popup token card: an icon and
 * short text, no pill. The icon and the words carry the meaning, and the colour only reinforces it.
 */
export function ExpiryChip({ view, plain = false }: ExpiryChipProps) {
  if (plain) {
    return (
      <span className={`expiry ${styles[`status-${view.status}`]}`} title={view.exact ?? view.detail}>
        <Icon name={EXPIRY_ICON[view.status]} className="chip-icon" />
        <span aria-hidden="true">{view.short}</span>
        <span className="sr-only">{view.detail}</span>
      </span>
    )
  }

  return (
    <StatusBadge tone={EXPIRY_TONE[view.status]} icon={EXPIRY_ICON[view.status]}>
      {view.text}
    </StatusBadge>
  )
}
