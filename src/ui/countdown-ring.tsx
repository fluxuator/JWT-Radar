import { cleanupLabel, countdownTone, formatCountdown, remainingShare } from '../lib/clipboard-cleanup'

const RING_RADIUS = 16.5
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

/**
 * Ring with the remaining time inside: green, amber for the final 30 seconds, red for the final 10. The arc is set
 * from the time left, so it never drifts. It has the size of the copy button (32px), so the card does not move.
 */
export function CountdownRing({
  remainingMs,
  totalMs,
  description,
  size = 'default',
}: {
  remainingMs: number
  totalMs: number
  /** What the ring counts down: its tooltip and accessible name. Without it the name is the time left. */
  description?: string
  /** `compact` is the 28px toolbar size, the height of the compact buttons beside it. */
  size?: 'default' | 'compact'
}) {
  const arcOffset = RING_LENGTH * (1 - remainingShare(remainingMs, totalMs))

  return (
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
        stroke-width={2}
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle
          cx={20}
          cy={20}
          r={RING_RADIUS}
          className="countdown-track"
          stroke-dasharray={RING_LENGTH}
          stroke-dashoffset={0}
          transform="rotate(-90 20 20)"
        />
        <circle
          cx={20}
          cy={20}
          r={RING_RADIUS}
          className="countdown-arc"
          stroke-dasharray={RING_LENGTH}
          stroke-dashoffset={arcOffset}
          transform="rotate(-90 20 20)"
        />
      </svg>
      <span className={countdownTextClass(formatCountdown(remainingMs))}>{formatCountdown(remainingMs)}</span>
    </span>
  )
}

/** Longer times need a smaller number to stay inside the ring: 4 characters (1:00, 9:59). */
function countdownTextClass(text: string): string {
  return text.length > 3 ? 'countdown-text countdown-text-long' : 'countdown-text'
}
