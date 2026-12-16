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
/**
 * Solid pause bars and play triangle, each on a viewBox cropped to its own visible shape, so the drawn glyph and its
 * box are the same size. On the 52px circle the glyph is 16px high: 11 x 16 for the pause bars (two 3.5px bars, a 4px
 * gap, 1.2px corners) and 13.5 x 16 for the play triangle (stroke-rounded, so its visible edge reaches the box).
 */
export type OverlayGlyph = 'pause' | 'play'

const OVERLAY_GLYPHS: Record<OverlayGlyph, { viewBox: string; node: ReactNode }> = {
  pause: {
    viewBox: '0 0 11 16',
    node: (
      <>
        <rect x="0" y="0" width="3.5" height="16" rx="1.2" />
        <rect x="7.5" y="0" width="3.5" height="16" rx="1.2" />
      </>
    ),
  },
  play: {
    viewBox: '0 0 13.5 16',
    node: (
      <path d="M1.5 1L12 8L1.5 15Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    ),
  },
}

export function PopupStateAction({
  visual,
  label,
  description,
  actionLabel,
  overlay,
  swapLabel = false,
  size = 'standard',
  passive = false,
  onClick,
}: {
  visual: ReactNode
  label: string
  /** Optional second line. Only used by passive informational states (Unsupported page). */
  description?: string
  actionLabel?: string
  overlay?: OverlayGlyph
  /**
   * When true, hovering or focusing the button swaps the status label for the action label.
   * Only the two large radar states (Waiting, Paused) opt in. Enable, Reload and the compact
   * radar keep their label visible at all times.
   */
  swapLabel?: boolean
  size?: 'standard' | 'compact'
  /**
   * Passive informational states (Unsupported page). Renders a div instead of a button: same
   * visual layout but no interaction, no elevation, no hover, no cursor change.
   */
  passive?: boolean
  onClick?: () => void
}) {
  const [engaged, setEngaged] = useState(false)
  const name = actionLabel === undefined ? label : `${label}: ${actionLabel}`
  const swaps = swapLabel && actionLabel !== undefined

  if (passive) {
    return (
      <div className={`popup-state-info popup-state-action-${size}`}>
        <StateCircle size={size} passive>
          {visual}
        </StateCircle>
        <p className="popup-state-label popup-state-info-label">{label}</p>
        {description !== undefined && <p className="popup-state-info-desc">{description}</p>}
      </div>
    )
  }

  return (
    <button
      type="button"
      className={`popup-state-action popup-state-action-${size}${engaged ? ' is-engaged' : ''}${overlay === undefined ? '' : ' has-overlay'}${swaps ? ' swap-label' : ''}`}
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
            <svg
              className={`popup-state-overlay-icon popup-state-overlay-${overlay}`}
              viewBox={OVERLAY_GLYPHS[overlay].viewBox}
              fill="currentColor"
            >
              {OVERLAY_GLYPHS[overlay].node}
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
