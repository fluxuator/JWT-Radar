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

/** Where a copy was made. Detected-token copies and Manual decoder copies have separate feedback. */
export type CopyOrigin = 'detected' | 'manual'

/**
 * chrome.storage.session key of the last cleanup that actually cleared the clipboard. It holds the fingerprint and the
 * copy identity, never the token, and it is written only after the clipboard write succeeded.
 */
export const CLEANUP_RESULT_KEY = 'clipboard:cleanup-result'

export interface CleanupResult {
  fingerprint: string
  origin: CopyOrigin
  /** Identity of the copy this result belongs to. Missing for copies made before identities existed. */
  copyId?: string
  /** Epoch milliseconds when the clipboard was cleared. */
  clearedAt: number
}

/** How long the "Clipboard cleared" confirmation stays visible. */
export const CLEARED_CONFIRM_MS = 2000

/** One pending cleanup. Only one exists at a time: a newer copy replaces it. */
export interface PendingCleanup {
  /** Where the copy was made. Missing means a detected-token copy. */
  origin?: CopyOrigin
  /** Identity of this copy, so feedback can match this copy and no other. */
  copyId?: string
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

/** What a cleanup did: replaced the token, left a clipboard that no longer held it, or found nothing tracked. */
export type CleanupOutcome = 'cleared' | 'unchanged' | 'none'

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

/** The longest value the countdown shows: 9:59. A longer delay still runs in full, it just reads 9:59 at first. */
export const MAX_COUNTDOWN_SECONDS = 9 * 60 + 59

/** Seconds left as a compact label: "42s" under a minute, "2:30" from a minute, never past "9:59". Never negative. */
export function formatCountdown(remainingMs: number): string {
  const total = Math.min(MAX_COUNTDOWN_SECONDS, Math.max(0, Math.ceil(remainingMs / 1000)))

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

/** Seconds left at which the cleanup countdown turns amber, then red. Fixed, whatever delay is configured. */
export const COUNTDOWN_WARNING_MS = 30_000
export const COUNTDOWN_CRITICAL_MS = 10_000

export type CountdownTone = 'safe' | 'warning' | 'critical'

/**
 * Colour role of the cleanup countdown: green while there is time, amber in the final 30 seconds, red in the final
 * 10. Each tone maps to a semantic colour token in CSS, so light and dark themes keep their contrast.
 */
export function countdownTone(remainingMs: number): CountdownTone {
  if (remainingMs <= COUNTDOWN_CRITICAL_MS) {
    return 'critical'
  }

  return remainingMs <= COUNTDOWN_WARNING_MS ? 'warning' : 'safe'
}

/** Share of the cleanup delay still left, 0 to 1. The ring and the arc both follow this. */
export function remainingShare(remainingMs: number, totalMs: number): number {
  return Math.min(1, Math.max(0, remainingMs / totalMs))
}
