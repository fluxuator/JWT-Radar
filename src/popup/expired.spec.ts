import { expiredToggleLabel, expiresAtMs, isExpiredAt, MAX_TIMER_MS, nextExpiryDelayMs } from './expired'

const SECOND = 1000
const NOW = 1_800_000_000_000

// Synthetic JWTs, not real credentials. Only the exp claim matters here.
const jwt = (payload: Record<string, unknown>) =>
  `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.c2lnbmF0dXJl`

describe(isExpiredAt, () => {
  it('is true once the exp claim has passed', () => {
    expect(isExpiredAt(jwt({ exp: NOW / SECOND - 1 }), NOW)).toBe(true)
  })

  it('is false while the exp claim is still ahead', () => {
    expect(isExpiredAt(jwt({ exp: NOW / SECOND + 60 }), NOW)).toBe(false)
  })

  it('is false for a token without an exp claim, so it stays visible', () => {
    expect(isExpiredAt(jwt({ sub: '1' }), NOW)).toBe(false)
  })

  it('is false for text that is not a JWT', () => {
    expect(isExpiredAt('not-a-token', NOW)).toBe(false)
  })
})

describe(expiredToggleLabel, () => {
  it('uses the singular for one expired token and the plural otherwise', () => {
    expect(expiredToggleLabel(1, false)).toBe('Show 1 expired token')
    expect(expiredToggleLabel(3, false)).toBe('Show 3 expired tokens')
  })

  it('offers to hide them again once they are shown', () => {
    expect(expiredToggleLabel(3, true)).toBe('Hide expired tokens')
  })
})

describe(nextExpiryDelayMs, () => {
  it('is undefined when no exp claim is still ahead', () => {
    expect(nextExpiryDelayMs([undefined, NOW - SECOND], NOW)).toBeUndefined()
    expect(nextExpiryDelayMs([], NOW)).toBeUndefined()
  })

  it('waits until the nearest future expiry, a millisecond past it', () => {
    expect(nextExpiryDelayMs([NOW + 5 * SECOND, NOW + 2 * SECOND, undefined], NOW)).toBe(2 * SECOND + 1)
  })

  it('never asks for more than the longest timer delay, so a distant expiry cannot fire early', () => {
    expect(nextExpiryDelayMs([NOW + 10 * 365 * 24 * 3600 * SECOND], NOW)).toBe(MAX_TIMER_MS)
  })
})

describe(expiresAtMs, () => {
  it('reads the exp claim in epoch milliseconds', () => {
    expect(expiresAtMs(jwt({ exp: 1_800_000_000 }))).toBe(1_800_000_000 * SECOND)
  })

  it('is undefined without an exp claim', () => {
    expect(expiresAtMs(jwt({ sub: '1' }))).toBeUndefined()
  })
})
