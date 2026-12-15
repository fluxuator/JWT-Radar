/**
 * Clipboard cleanup decisions. Pure functions, so the rules can be tested without Chrome.
 *
 * The clipboard holds the raw token, so the pending record keeps only a SHA-256 fingerprint of it. The raw JWT is
 * never written to storage. Cleanup is best effort: it cannot reach clipboard history, other apps or synced clipboards.
 */

/** chrome.storage.session key holding the single pending cleanup. Never written to local storage. */
export const PENDING_KEY = 'clipboard:pending'

/** Both clipboard permissions are optional and requested together from the auto-clear switch. */
export const CLIPBOARD_PERMISSIONS: chrome.permissions.Permissions = {
  permissions: ['clipboardRead', 'clipboardWrite'],
}

export const CLIPBOARD_TIMEOUT_OPTIONS_MS = [30_000, 60_000, 120_000, 300_000] as const
export type ClipboardTimeoutMs = (typeof CLIPBOARD_TIMEOUT_OPTIONS_MS)[number]

export const CLIPBOARD_TIMEOUT_DEFAULT_MS: ClipboardTimeoutMs = 60_000

/** What the clipboard holds is replaced with a single space. An empty write is not possible from an offscreen document. */
export const CLEARED_CLIPBOARD_VALUE = ' '

/** One pending cleanup. Only one exists at a time: a newer copy replaces it. */
export interface PendingCleanup {
  /** First 16 hex characters of SHA-256 of the copied token. Used for matching and as a stable short name. */
  fingerprint: string
  /**
   * Absolute deadline in epoch milliseconds, or null when auto-clear is off. The copy is still tracked so the
   * Clear copied token command can use it. Remaining time is always deadline minus now, never a counter.
   */
  deadlineMs: number | null
  /** Tab the copy came from, so popup and DevTools can show it. */
  tabId: number
}

/** A pending cleanup that has a timer. Only these show a countdown. */
export type TimedCleanup = PendingCleanup & { deadlineMs: number }

export function isTimed(pending: PendingCleanup | undefined): pending is TimedCleanup {
  return pending !== undefined && pending.deadlineMs !== null
}

export type CleanupDecision = 'clear' | 'keep-unrelated' | 'drop'

/**
 * Decides what to do when the cleanup alarm fires.
 * - `drop`: permission was revoked, so nothing can be read. The pending record is removed.
 * - `keep-unrelated`: the clipboard holds other content now, so it is left untouched.
 * - `clear`: the clipboard still holds the copied token, so it is replaced.
 */
export function decideCleanup(input: {
  pending: PendingCleanup | undefined
  clipboardFingerprint: string | null
  permissionGranted: boolean
}): CleanupDecision {
  if (!input.pending || !input.permissionGranted) {
    return 'drop'
  }

  return input.clipboardFingerprint === input.pending.fingerprint ? 'clear' : 'keep-unrelated'
}

/** Seconds left as a compact label: "42s", "2:30" for longer spans. Never negative. */
export function formatCountdown(remainingMs: number): string {
  const total = Math.max(0, Math.ceil(remainingMs / 1000))

  if (total < 60) {
    return `${total}s`
  }

  const minutes = Math.floor(total / 60)
  const seconds = String(total % 60).padStart(2, '0')

  return `${minutes}:${seconds}`
}

/** Copy success feedback duration, from the product spec. */
export const COPY_SUCCESS_MS = 1500

/** Long text for tooltips and screen readers, in the spec's wording. */
export function cleanupLabel(remainingMs: number): string {
  return `Clipboard cleanup scheduled in ${Math.max(0, Math.ceil(remainingMs / 1000))} seconds`
}

/** SHA-256 hex prefix of a token. Works in the service worker, offscreen documents and Node 24. */
export async function fingerprintOf(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')

  return hex.slice(0, 16)
}

/**
 * Colour progression of the cleanup countdown, as shares of the configured delay left: green at the start, yellow
 * at half, orange at a third, red from a sixth. For a 60 second delay that is 60, 30, 20 and 10 seconds. The stops
 * scale with the delay, so any configured timeout reads the same way.
 */
const COUNTDOWN_STOPS = [
  { share: 1, token: 'green' },
  { share: 1 / 2, token: 'yellow' },
  { share: 1 / 3, token: 'orange' },
  { share: 1 / 6, token: 'red' },
] as const

/**
 * A CSS colour between the two stops around the share left. The colours are theme tokens (`--countdown-green` and
 * so on), so light and dark each get a palette with enough contrast. Below the last stop it stays red.
 */
export function countdownColor(remainingMs: number, totalMs: number): string {
  const share = remainingShare(remainingMs, totalMs)
  const last = COUNTDOWN_STOPS[COUNTDOWN_STOPS.length - 1]

  if (share <= last.share) {
    return `var(--countdown-${last.token})`
  }

  const index = COUNTDOWN_STOPS.findIndex((_stop, position) => share >= COUNTDOWN_STOPS[position + 1].share)
  const from = COUNTDOWN_STOPS[index]
  const to = COUNTDOWN_STOPS[index + 1]
  // 100 at the earlier stop, 0 at the later one.
  const fromPercent = Math.round(((share - to.share) / (from.share - to.share)) * 100)

  return `color-mix(in srgb, var(--countdown-${from.token}) ${fromPercent}%, var(--countdown-${to.token}))`
}

/** Share of the cleanup delay still left, 0 to 1. The ring and the arc both follow this. */
export function remainingShare(remainingMs: number, totalMs: number): number {
  return Math.min(1, Math.max(0, remainingMs / totalMs))
}
