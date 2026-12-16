import { ReactNode, useState } from 'react'

import { Icon } from './icon'
import { IconName } from './icons'

/** Each tone maps to the classes that style it. Add a tone here, not as a new component. */
const TONE_CLASSES = {
  reload: 'primary centered',
  enable: 'primary centered',
  secondary: 'secondary',
} as const

export type ActionTone = keyof typeof TONE_CLASSES

/** The one popup action button: an icon, a label and a tone. Every state builds its actions from this. */
export function ActionButton({
  tone,
  icon,
  label,
  onClick,
}: {
  tone: ActionTone
  icon: IconName
  label: string
  onClick: () => void
}) {
  return (
    <button type="button" className={`button ${TONE_CLASSES[tone]}`} onClick={onClick}>
      <Icon name={icon} className="button-icon" />
      {label}
    </button>
  )
}

/**
 * A circular popup state visual. Interactive states put a 52px (standard) or 36px (compact) circle around the icon or
 * the radar. Passive states (Unsupported) use the same circle without elevation or hover.
 */
export function StateCircle({
  children,
  size = 'standard',
  passive = false,
}: {
  children: ReactNode
  size?: 'standard' | 'compact'
  passive?: boolean
}) {
  return (
    <span className={`popup-state-circle popup-state-circle-${size}${passive ? ' popup-state-passive' : ''}`}>
      {children}
    </span>
  )
}

/**
 * The one circular action of a popup state. The circle and the label are one button, so a click on either runs it and
 * one Tab stop covers both.
 *
 * `label` is the state's own text. `actionLabel` is what the click does; when it is given, hovering or focusing the
 * control swaps the label for it (the label area keeps its size) and shows the pause or play glyph over the visual. The
 * accessible name is "label: actionLabel", so the visible text is part of the name.
 */
/** Solid pause bars and play triangle with rounded corners. Both fill a 24 unit box centred on 12, 12. */
export type OverlayGlyph = 'pause' | 'play'

const OVERLAY_GLYPHS: Record<OverlayGlyph, ReactNode> = {
  pause: (
    <>
      <rect x="6.4" y="5" width="3.8" height="14" rx="1.4" />
      <rect x="13.8" y="5" width="3.8" height="14" rx="1.4" />
    </>
  ),
  play: <path d="M7.2 5.8L16.8 12L7.2 18.2Z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />,
}

export function PopupStateAction({
  visual,
  label,
  actionLabel,
  overlay,
  size = 'standard',
  onClick,
}: {
  visual: ReactNode
  label: string
  actionLabel?: string
  overlay?: OverlayGlyph
  size?: 'standard' | 'compact'
  onClick: () => void
}) {
  const [engaged, setEngaged] = useState(false)
  const name = actionLabel === undefined ? label : `${label}: ${actionLabel}`

  return (
    <button
      type="button"
      className={`popup-state-action popup-state-action-${size}${engaged ? ' is-engaged' : ''}${overlay === undefined ? '' : ' has-overlay'}`}
      aria-label={name}
      onClick={onClick}
      onPointerEnter={() => setEngaged(true)}
      onPointerLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={() => setEngaged(false)}
    >
      <StateCircle size={size}>
        {visual}
        {overlay !== undefined && (
          <span className="popup-state-overlay" aria-hidden="true">
            <svg className="popup-state-overlay-icon" viewBox="0 0 24 24" fill="currentColor">
              {OVERLAY_GLYPHS[overlay]}
            </svg>
          </span>
        )}
      </StateCircle>
      <span className="popup-state-label">
        <span className="popup-state-label-text">{label}</span>
        {actionLabel !== undefined && <span className="popup-state-label-action">{actionLabel}</span>}
      </span>
    </button>
  )
}

/** Settings is icon-only, so it keeps its own markup: a 32px hit area with an accessible name and a tooltip. */
export function SettingsButton({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <button
      type="button"
      className="button icon settings-button"
      aria-label="JWT Radar settings"
      title="Settings"
      onClick={onOpenSettings}
    >
      <Icon name="gear" className="button-icon" />
    </button>
  )
}

export function ManageWebsitesLink({ onManage }: { onManage: () => void }) {
  return (
    <button type="button" className="link secondary" onClick={onManage}>
      Manage allowed websites
    </button>
  )
}
