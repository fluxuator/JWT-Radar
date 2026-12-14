import { cleanupLabel, TimedCleanup } from '../lib/clipboard-cleanup'

/** Result of the last copy from a card, shown for COPY_SUCCESS_MS. */
export type Flash = 'copied' | 'failed'

/** Accessible name of a token card, including its state. Plain English, read when focus lands on the card. */
export function cardLabel(
  name: string,
  flash: Flash | undefined,
  pending: TimedCleanup | undefined,
  nowMs: number
): string {
  if (flash === 'failed') {
    return `${name}. Copy failed`
  }
  if (flash === 'copied') {
    return `${name}. Copied`
  }
  if (pending) {
    return `${name}. ${cleanupLabel(pending.deadlineMs - nowMs)}`
  }

  return `${name}. Copy token`
}
