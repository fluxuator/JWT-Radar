import { isTokenExpired, nextExpiryAtMs, visibleTokens } from './visible-tokens'

const NOW = 1_800_000_000_000

/** Synthetic unsigned JWT with the given payload. */
function jwt(payload: Record<string, unknown>): string {
  const part = (value: unknown): string => btoa(JSON.stringify(value)).replace(/=+$/, '')

  return `${part({ alg: 'none' })}.${part(payload)}.sig`
}

const expired = { token: jwt({ exp: NOW / 1000 - 10 }) }
const live = { token: jwt({ exp: NOW / 1000 + 600 }) }
const noExp = { token: jwt({ sub: 'a' }) }
const notJwt = { token: 'not-a-jwt' }

describe('isTokenExpired', () => {
  it('is true only when the exp claim has passed', () => {
    expect(isTokenExpired(expired.token, NOW)).toBe(true)
    expect(isTokenExpired(live.token, NOW)).toBe(false)
    expect(isTokenExpired(noExp.token, NOW)).toBe(false)
    expect(isTokenExpired(notJwt.token, NOW)).toBe(false)
  })
})

describe('visibleTokens', () => {
  const all = [expired, live, noExp, notJwt]

  it('leaves out expired tokens when they are hidden', () => {
    expect(visibleTokens(all, NOW, true)).toEqual([live, noExp, notJwt])
  })

  it('keeps every token when expired tokens are shown', () => {
    expect(visibleTokens(all, NOW, false)).toEqual(all)
  })

  it('follows the clock: a token is visible before its exp and hidden after it', () => {
    const exp = NOW + 5000

    expect(visibleTokens([{ token: jwt({ exp: exp / 1000 }) }], exp - 1, true)).toHaveLength(1)
    expect(visibleTokens([{ token: jwt({ exp: exp / 1000 }) }], exp, true)).toHaveLength(0)
  })
})

describe('nextExpiryAtMs', () => {
  it('returns the nearest exp that is still ahead', () => {
    const soon = { token: jwt({ exp: NOW / 1000 + 30 }) }

    expect(nextExpiryAtMs([expired, live, soon, noExp], NOW)).toBe(NOW + 30_000)
  })

  it('is undefined when nothing will expire later', () => {
    expect(nextExpiryAtMs([expired, noExp, notJwt], NOW)).toBeUndefined()
  })
})
