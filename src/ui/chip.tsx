import { ComponentChildren } from 'preact'

import { ExpiryStatus, ExpiryView } from '../lib/token-view'

import { Icon } from './icon'
import { IconName } from './icons'

export const EXPIRY_ICON: Record<ExpiryStatus, IconName> = {
  normal: 'clock',
  expiring: 'triangle',
  expired: 'circleX',
  pending: 'clock',
  none: 'clock',
  invalid: 'circleX',
}

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'error'

const EXPIRY_TONE: Record<ExpiryStatus, BadgeTone> = {
  normal: 'neutral',
  pending: 'neutral',
  none: 'neutral',
  expiring: 'warning',
  expired: 'error',
  invalid: 'error',
}

/**
 * The one status badge: a soft tinted pill with an icon and text. The colours come from the `--badge-*` tokens in
 * theme.css, so every badge in the app has the same look. It is informational, not a control: no border, no shadow,
 * no hover or pointer cursor.
 */
export function StatusBadge({
  tone,
  icon,
  children,
}: {
  tone: BadgeTone
  icon: IconName
  children: ComponentChildren
}) {
  return (
    <span className={`chip tone-${tone}`}>
      <Icon name={icon} className="chip-icon" />
      <span>{children}</span>
    </span>
  )
}

/**
 * Expiry status. A badge in the DevTools panel. In plain mode it is metadata for a popup token card: an icon and
 * short text, no pill. The icon and the words carry the meaning, and the colour only reinforces it.
 */
export function ExpiryChip({ view, plain = false }: { view: ExpiryView; plain?: boolean }) {
  if (plain) {
    // Metadata, not a control: no border or background. The short text is what is seen. The tooltip is the exact time
    // with its time zone when the token has one, and a screen reader reads the full wording. The icon and the words
    // still carry the status, colour only reinforces it.
    return (
      <span className={`expiry status-${view.status}`} title={view.exact ?? view.detail}>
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

const INFO_ICON: Record<BadgeTone, IconName> = {
  neutral: 'help',
  success: 'check',
  warning: 'shieldAlert',
  error: 'circleX',
}

/**
 * Information badge with a tone. Each tone has its own icon, so the meaning never depends on colour. Success is only
 * about decoding: it never says the signature was checked.
 */
export function InfoChip({ text, tone = 'neutral' }: { text: string; tone?: BadgeTone }) {
  return (
    <StatusBadge tone={tone} icon={INFO_ICON[tone]}>
      {text}
    </StatusBadge>
  )
}
