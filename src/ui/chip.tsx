import { ExpiryStatus, ExpiryView } from '../lib/token-view'

import { Icon } from './icon'
import { IconName } from './icons'

export const EXPIRY_ICON: Record<ExpiryStatus, IconName> = {
  normal: 'clock',
  expiring: 'triangle',
  expired: 'circleX',
  pending: 'clock',
  none: 'infinity',
  invalid: 'alertCircle',
}

/**
 * Expiry status as an icon plus text. The icon and the words carry the meaning, and the colour comes from the
 * `status-<status>` class, so the chip still reads correctly without colour.
 */
export function ExpiryChip({ view }: { view: ExpiryView }) {
  return (
    <span className={`chip status-${view.status}`}>
      <Icon name={EXPIRY_ICON[view.status]} className="chip-icon" />
      <span>{view.text}</span>
    </span>
  )
}

export type InfoTone = 'neutral' | 'success' | 'warning' | 'error'

const INFO_ICON: Record<InfoTone, IconName> = {
  neutral: 'help',
  success: 'check',
  warning: 'shieldAlert',
  error: 'alertCircle',
}

const INFO_CLASS: Record<InfoTone, string> = {
  neutral: 'status-info',
  success: 'status-success',
  warning: 'status-warning',
  error: 'status-error',
}

/**
 * Information chip with a tone. Each tone has its own icon, so the meaning never depends on colour. Success is only
 * about decoding: it never says the signature was checked.
 */
export function InfoChip({ text, tone = 'neutral' }: { text: string; tone?: InfoTone }) {
  return (
    <span className={`chip ${INFO_CLASS[tone]}`}>
      <Icon name={INFO_ICON[tone]} className="chip-icon" />
      <span>{text}</span>
    </span>
  )
}
