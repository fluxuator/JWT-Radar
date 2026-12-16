import { cleanupLabel, countdownTone, formatCountdown, remainingShare } from '../lib/clipboard-cleanup'

import { Icon } from './icon'
import { IconName } from './icons'

const RING_RADIUS = 16
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

/**
 * Ring with the remaining time inside: green, amber for the final 30 seconds, red for the final 10. The arc is set
 * from the time left, so it never drifts. It has the size of the copy button (32px), so the card does not move.
 */
export function CountdownRing({
  remainingMs,
  totalMs,
  caption,
  description,
  size = 'default',
}: {
  remainingMs: number
  totalMs: number
  /** Icon and short text under the ring, outside the layout, so the ring stays where the copy button is. */
  caption?: { icon: IconName; text: string }
  /** What the ring counts down: its tooltip and accessible name. Without it the name is the time left. */
  description?: string
  /** `compact` is the 28px toolbar size, the height of the compact buttons beside it. */
  size?: 'default' | 'compact'
}) {
  const arcOffset = RING_LENGTH * (1 - remainingShare(remainingMs, totalMs))
  const ring = (
    <span
      className={['countdown', `countdown-${countdownTone(remainingMs)}`, size === 'compact' && 'countdown-compact']
        .filter(Boolean)
        .join(' ')}
      role="img"
      aria-label={description ?? cleanupLabel(remainingMs)}
      title={description}
    >
      <svg
        viewBox="0 0 40 40"
        className="countdown-ring"
        aria-hidden="true"
        focusable="false"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle
          cx={20}
          cy={20}
          r={RING_RADIUS}
          className="countdown-track"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={0}
          transform="rotate(-90 20 20)"
        />
        <circle
          cx={20}
          cy={20}
          r={RING_RADIUS}
          className="countdown-arc"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={arcOffset}
          transform="rotate(-90 20 20)"
        />
      </svg>
      <span
        className={formatCountdown(remainingMs).length > 3 ? 'countdown-text countdown-text-long' : 'countdown-text'}
      >
        {formatCountdown(remainingMs)}
      </span>
    </span>
  )

  if (caption === undefined) {
    return ring
  }

  return (
    <span className="countdown-with-caption">
      {ring}
      {/* The card's accessible name already says what the ring counts down. */}
      <span className="countdown-caption" aria-hidden="true" title={description}>
        <Icon name={caption.icon} className="countdown-caption-icon" />
        {caption.text}
      </span>
    </span>
  )
}
