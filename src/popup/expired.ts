import { claimTimes, parseJwt } from '../lib/jwt'
import { describeExpiry } from '../lib/token-view'

/** The longest delay setTimeout accepts. A later expiry is reached in steps, so it never fires early or in a loop. */
export const MAX_TIMER_MS = 2_147_483_647

/** True when the token's exp claim has passed at nowMs. Tokens without an exp claim are never expired. */
export function isExpiredAt(token: string, nowMs: number): boolean {
  return describeExpiry(token, nowMs).status === 'expired'
}

/** The disclosure label under the list while expired tokens are hidden or shown. */
export function expiredToggleLabel(count: number, expanded: boolean): string {
  if (expanded) {
    return 'Hide expired tokens'
  }

  return count === 1 ? 'Show 1 expired token' : `Show ${count} expired tokens`
}

/**
 * Milliseconds until the next exp claim in the list passes, or undefined when none is still ahead. The popup sleeps
 * for this long and then re-reads visibility, so no polling runs while it is open.
 */
export function nextExpiryDelayMs(expiries: (number | undefined)[], nowMs: number): number | undefined {
  const ahead = expiries.filter((at): at is number => at !== undefined && at > nowMs)

  if (ahead.length === 0) {
    return undefined
  }

  return Math.min(Math.min(...ahead) - nowMs + 1, MAX_TIMER_MS)
}

/** The exp claim as epoch milliseconds, or undefined when the token has none or is not a JWT. */
export function expiresAtMs(token: string): number | undefined {
  const parsed = parseJwt(token)

  return parsed ? claimTimes(parsed.payload).exp?.epochMilliseconds : undefined
}
