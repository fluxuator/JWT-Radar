import { cleanupLabel, countdownTone, formatCountdown, remainingShare } from '../lib/clipboard-cleanup'

const RING_RADIUS = 16
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

/** Violet ring with the remaining time inside. The arc is set from the time left, so it never drifts. */
export function CountdownRing({
  remainingMs,
  totalMs,
  caption,
}: {
  remainingMs: number
  totalMs: number
  /** Short text shown to the left of the ring. The ring stays the same size. */
  caption?: string
}) {
  const arcOffset = RING_LENGTH * (1 - remainingShare(remainingMs, totalMs))
  const ring = (
    <span
      className={`countdown countdown-${countdownTone(remainingMs)}`}
      role="img"
      aria-label={cleanupLabel(remainingMs)}
      title="Clipboard cleanup countdown. It is not the token expiry."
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
      <span className="countdown-text">{formatCountdown(remainingMs)}</span>
    </span>
  )

  if (caption === undefined) {
    return ring
  }

  return (
    <span className="countdown-with-caption">
      {/* The card's accessible name already says what the ring counts down. */}
      <span className="countdown-caption" aria-hidden="true">
        {caption}
      </span>
      {ring}
    </span>
  )
}
