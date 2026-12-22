import { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'

import { Icon } from './icon'
import { IconName } from './icons'

/** Each tone maps to the classes that style it. Add a tone here, not as a new component. */
const TONE_CLASSES = {
  reload: 'primary centered',
  enable: 'primary centered',
  secondary: 'secondary centered',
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
 * The shared bottom action area of the popup: the primary action a state needs (and at most one secondary action),
 * directly above the footer. Buttons fill the width. It sits outside any scrolling content and has no fixed height.
 */
export function BottomActions({ children }: { children: ComponentChildren }) {
  return <div className="popup-actions">{children}</div>
}

/**
 * A circular popup state visual: the radar or an icon in one circle. Interactive states are buttons around it. Passive
 * states (Unsupported, Not allowed, Reload) use the same circle without elevation or hover.
 */
export function StateCircle({ children, passive = false }: { children: ComponentChildren; passive?: boolean }) {
  return <span className={`popup-state-circle${passive ? ' popup-state-passive' : ''}`}>{children}</span>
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

const OVERLAY_GLYPHS: Record<OverlayGlyph, { viewBox: string; node: ComponentChildren }> = {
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
      <path
        d="M1.5 1L12 8L1.5 15Z"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
      />
    ),
  },
}

/** True when the browser would draw the keyboard focus ring on the element. Where it cannot tell, focus counts. */
function showsFocusRing(element: HTMLElement): boolean {
  try {
    return element.matches(':focus-visible')
  } catch {
    return true
  }
}

export function PopupStateAction({
  visual,
  label,
  description,
  actionLabel,
  overlay,
  swapLabel = false,
  passive = false,
  adaptive = false,
  compact = false,
  reserveLabel,
  onClick,
}: {
  visual: ComponentChildren
  label: string
  /** Optional second line. Only used by passive informational states (Unsupported page). */
  description?: string
  actionLabel?: string
  overlay?: OverlayGlyph
  /**
   * When true, hovering or focusing the button swaps the status label for the action label.
   * Only the two radar states without a token list (Waiting, Paused) opt in. The label never disappears: it is
   * replaced by the action wording and keeps its place.
   */
  swapLabel?: boolean
  /**
   * Passive informational states (Unsupported page). Renders a div instead of a button: same
   * visual layout but no interaction, no elevation, no hover, no cursor change.
   */
  passive?: boolean
  /**
   * The radar of the token list: one control with two layouts. The large circle with its label below is the normal
   * one. With `compact` it becomes a full-width pill with a small radar and the label beside it. The same elements
   * move and resize, so the radar keeps running through the change.
   */
  adaptive?: boolean
  compact?: boolean
  /** The other wording the label takes (Pause or Resume). The compact layout reserves room for the longer of the two, so the radar stays put when the label changes. */
  reserveLabel?: string
  onClick?: () => void
}) {
  // Hover and keyboard focus show the action. A mouse click leaves focus on the button without a ring, and that
  // alone must not keep the action on show after the pointer leaves.
  const [hovered, setHovered] = useState(false)
  const [keyboardFocus, setKeyboardFocus] = useState(false)
  const engaged = hovered || keyboardFocus
  const name = actionLabel === undefined ? label : `${label}: ${actionLabel}`
  const swaps = swapLabel && actionLabel !== undefined
  const labelRef = useRef<HTMLSpanElement>(null)
  const reserveRef = useRef<HTMLSpanElement>(null)
  const [labelWidths, setLabelWidths] = useState<{ own: number; max: number }>()

  // The adaptive layout places the label with CSS, so it needs the width of its text and of the longer wording.
  useLayoutEffect(() => {
    if (adaptive && labelRef.current) {
      const own = labelRef.current.offsetWidth

      setLabelWidths({ own, max: Math.max(own, reserveRef.current?.offsetWidth ?? 0) })
    }
  }, [adaptive, label, actionLabel, reserveLabel])

  if (passive) {
    return (
      <div className="popup-state-info">
        <StateCircle passive>{visual}</StateCircle>
        <p className="popup-state-label popup-state-info-label">{label}</p>
        {description !== undefined && <p className="popup-state-info-desc">{description}</p>}
      </div>
    )
  }

  return (
    <button
      type="button"
      className={`popup-state-action${engaged ? ' is-engaged' : ''}${overlay === undefined ? '' : ' has-overlay'}${swaps ? ' swap-label' : ''}${adaptive ? ' is-adaptive' : ''}${compact ? ' is-compact' : ''}`}
      style={
        adaptive && labelWidths
          ? { '--label-w': `${labelWidths.own}px`, '--label-max': `${labelWidths.max}px` }
          : undefined
      }
      aria-label={name}
      onClick={onClick}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setKeyboardFocus(showsFocusRing(event.currentTarget))}
      onBlur={() => setKeyboardFocus(false)}
      onKeyDown={() => setKeyboardFocus(true)}
    >
      <StateCircle>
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
      <span ref={labelRef} className="popup-state-label">
        <span className="popup-state-label-text">{label}</span>
        {actionLabel !== undefined && <span className="popup-state-label-action">{actionLabel}</span>}
        {reserveLabel !== undefined && (
          <span ref={reserveRef} className="popup-state-label-reserve" aria-hidden="true">
            {reserveLabel}
          </span>
        )}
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
