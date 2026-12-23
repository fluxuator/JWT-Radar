/** Per-tab token display names and expiry formatting. The popup uses it for list titles; the DevTools panel uses it for claim timing. */

import { Temporal } from 'temporal-polyfill'

import { claimTimes, expiryState, parseJwt } from './jwt'
import { formatAbsolute, formatCompactSpan, formatExact, formatRelative } from './time'
import { TokenSource } from './token-store'

/**
 * A token counts as "expiring" when its exp claim is less than this far away. The value is shared by the popup
 * and the DevTools panel, so both show the same state. Change it here only.
 */
export const EXPIRING_SOON_MS = 5 * 60 * 1000

/**
 * Each status has its own icon and wording, and a CSS class `status-<status>`. Colour is never the only cue.
 * - normal: exp is further away than EXPIRING_SOON_MS
 * - expiring: exp is within EXPIRING_SOON_MS
 * - expired: exp has passed
 * - pending: nbf is still in the future
 * - none: the token has no exp claim
 * - invalid: the token does not decode, or exp is not a usable time
 */
export type ExpiryStatus = 'normal' | 'expiring' | 'expired' | 'pending' | 'none' | 'invalid'

export interface ExpiryView {
  status: ExpiryStatus
  text: string
  /** Short wording for tight places: "Expires in 4 days", "Expires in 5 min", "Expired", "No expiry". */
  short: string
  /** The full wording for a tooltip and screen readers, with the exact local time when the token has one. */
  detail: string
  /** The exact exp time with seconds and time zone, when the token has an exp claim. For a tooltip. */
  exact?: string
}

/**
 * Expiry wording shared by the popup and the DevTools panel. The status describes the exp and nbf claims only.
 * It says nothing about the signature or whether the token is authentic.
 */
export function describeExpiry(token: string, nowMs: number, timeZone = Temporal.Now.timeZoneId()): ExpiryView {
  const parsed = parseJwt(token)

  if (!parsed) {
    return plain('invalid', 'Not a JWT')
  }

  const now = Temporal.Instant.fromEpochMilliseconds(nowMs)
  const { exp, nbf } = claimTimes(parsed.payload)
  const at = (instant: Temporal.Instant): string => `(${formatAbsolute(instant, timeZone)})`

  if (parsed.payload.exp !== undefined && exp === undefined) {
    return plain('invalid', 'Expiry claim is not a valid time')
  }

  switch (expiryState(parsed.payload, nowMs)) {
    case 'expired': {
      const text = exp ? `Expired ${formatRelative(exp, now)}` : 'Expired'

      return {
        status: 'expired',
        text,
        short: 'Expired',
        detail: exp ? `${text} ${at(exp)}` : text,
        exact: exp ? `Expired ${formatExact(exp, timeZone)}` : undefined,
      }
    }
    case 'not-yet-valid': {
      const text = nbf ? `Not yet valid, starts ${formatRelative(nbf, now)}` : 'Not yet valid'

      return {
        status: 'pending',
        text,
        short: 'Not yet valid',
        detail: nbf ? `${text} ${at(nbf)}` : text,
      }
    }
    case 'none':
      return {
        status: 'none',
        text: 'No expiry claim',
        short: 'No expiry',
        detail: 'No expiration claim (exp)',
      }
    case 'valid': {
      if (!exp) {
        return {
          status: 'none',
          text: 'No expiry claim',
          short: 'No expiry',
          detail: 'No expiration claim (exp)',
        }
      }

      const remainingMs = exp.epochMilliseconds - nowMs
      const status: ExpiryStatus = remainingMs < EXPIRING_SOON_MS ? 'expiring' : 'normal'
      const text = `Expires ${formatRelative(exp, now)}`

      return {
        status,
        text,
        short: `Expires in ${formatCompactSpan(remainingMs)}`,
        detail: `${text} ${at(exp)}`,
        exact: `Expires ${formatExact(exp, timeZone)}`,
      }
    }
  }
}

/** A status whose short and full wording are the same. */
function plain(status: ExpiryStatus, text: string): ExpiryView {
  return {
    status,
    text,
    short: text,
    detail: text,
  }
}

/** Readable name of where a token was found. Shared by the popup and the DevTools panel. */
export function sourceLabel(source: TokenSource): string {
  switch (source) {
    case 'header':
      return 'Authorization header'
    case 'local-storage':
      return 'Local storage'
    case 'session-storage':
      return 'Session storage'
    case 'cookie':
      return 'Cookies'
  }
}
