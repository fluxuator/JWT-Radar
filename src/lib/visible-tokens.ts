/** Token visibility for all surfaces: popup, DevTools panel, toolbar badge. Filters expired when the user prefers it; otherwise returns every record unchanged. */

import { claimTimes, expiryState, parseJwt } from './jwt'

/** True when the token's exp claim has passed at nowMs. Tokens without an exp claim, or that do not decode, are not. */
export function isTokenExpired(token: string, nowMs: number): boolean {
  const parsed = parseJwt(token)

  return parsed !== null && expiryState(parsed.payload, nowMs) === 'expired'
}

/**
 * The tokens a surface shows: the popup list, the heading count, the toolbar badge, the radar markers and Quick Copy
 * all use this one rule. With "Hide expired tokens" on, expired tokens are left out. Nothing is deleted: the stored
 * list and the DevTools panel keep every token until it is removed or its retention ends.
 */
export function visibleTokens<T extends { token: string }>(records: T[], nowMs: number, hideExpired: boolean): T[] {
  return hideExpired ? records.filter((record) => !isTokenExpired(record.token, nowMs)) : records
}

/** The next exp claim still ahead of nowMs, in epoch milliseconds, or undefined when no token will expire later. */
export function nextExpiryAtMs(records: { token: string }[], nowMs: number): number | undefined {
  const ahead = records.flatMap((record) => {
    const parsed = parseJwt(record.token)
    const exp = parsed ? claimTimes(parsed.payload).exp?.epochMilliseconds : undefined

    return exp !== undefined && exp > nowMs ? [exp] : []
  })

  return ahead.length === 0 ? undefined : Math.min(...ahead)
}
