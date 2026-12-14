import { Temporal } from 'temporal-polyfill'

import { claimTimes, expiryState, parseJwt } from './jwt'
import { formatRelative } from './time'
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
}

/**
 * Expiry wording shared by the popup and the DevTools panel. The status describes the exp and nbf claims only.
 * It says nothing about the signature or whether the token is authentic.
 */
export function describeExpiry(token: string, nowMs: number): ExpiryView {
  const parsed = parseJwt(token)

  if (!parsed) {
    return { status: 'invalid', text: 'Not a JWT' }
  }

  const now = Temporal.Instant.fromEpochMilliseconds(nowMs)
  const { exp, nbf } = claimTimes(parsed.payload)

  if (parsed.payload.exp !== undefined && exp === undefined) {
    return { status: 'invalid', text: 'Expiry claim is not a valid time' }
  }

  switch (expiryState(parsed.payload, nowMs)) {
    case 'expired':
      return { status: 'expired', text: exp ? `Expired ${formatRelative(exp, now)}` : 'Expired' }
    case 'not-yet-valid':
      return { status: 'pending', text: nbf ? `Not yet valid, starts ${formatRelative(nbf, now)}` : 'Not yet valid' }
    case 'none':
      return { status: 'none', text: 'No expiry claim' }
    case 'valid': {
      if (!exp) {
        return { status: 'none', text: 'No expiry claim' }
      }

      const remainingMs = exp.epochMilliseconds - nowMs
      const status: ExpiryStatus = remainingMs < EXPIRING_SOON_MS ? 'expiring' : 'normal'

      return { status, text: `Expires ${formatRelative(exp, now)}` }
    }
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
