import { ambiguousFingerprints, radarTokens, statusOf, TokenRowModel } from './view'

const ALLOWED = {
  authorized: true,
  paused: false,
  origin: 'https://example.com',
  needsReload: true,
  unsupported: false,
  cleared: false,
  tokens: [],
}
const TOKEN = {
  token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl',
  sources: [],
  names: [],
  firstSeen: 0,
  lastSeen: 0,
}

describe(statusOf, () => {
  it('is off until the site is allowed', () => {
    expect(statusOf({ ...ALLOWED, authorized: false })).toBe('off')
  })

  it('is paused when monitoring is paused for an allowed site', () => {
    expect(
      statusOf({
        ...ALLOWED,
        paused: true,
        tokens: [TOKEN],
      })
    ).toBe('paused')
  })

  it('asks for a reload when the page was open before the site was allowed and has no token', () => {
    expect(statusOf(ALLOWED)).toBe('reload')
  })

  it('is on, not reload, when the page was read from the start and simply has no token', () => {
    expect(statusOf({ ...ALLOWED, needsReload: false })).toBe('on')
  })

  it('is on once a token has been read', () => {
    expect(statusOf({ ...ALLOWED, tokens: [TOKEN] })).toBe('on')
  })
})

describe(radarTokens, () => {
  const jwtWith = (payload: Record<string, unknown>) =>
    `${btoa('{"alg":"none"}')}.${btoa(JSON.stringify(payload))}.c2ln`.replaceAll('=', '')
  const row = (fingerprint: string, payload: Record<string, unknown>): TokenRowModel =>
    ({
      fingerprint,
      item: {
        ...TOKEN,
        token: jwtWith(payload),
        lastSeen: 5,
      },
    }) as unknown as TokenRowModel

  it('keeps one entry per row with its fingerprint and last detection time', () => {
    expect(radarTokens([row('aa', {})], 1000)).toEqual([
      {
        id: 'aa',
        lastSeen: 5,
        inactive: false,
      },
    ])
  })

  it('marks a token inactive once its exp has passed, and not before or without exp', () => {
    const rows = [row('old', { exp: 1 }), row('new', { exp: 9_999_999_999 }), row('none', {})]

    expect(radarTokens(rows, 5_000_000).map((token) => token.inactive)).toEqual([true, false, false])
  })
})

describe(ambiguousFingerprints, () => {
  const named = (fingerprint: string, keyName: string | undefined) => ({ fingerprint, keyName }) as TokenRowModel

  it('marks only the cards that share a name with another visible card', () => {
    const rows = [named('a', 'access_token'), named('b', 'access_token'), named('c', 'session'), named('d', undefined)]

    expect([...ambiguousFingerprints(rows)]).toEqual(['a', 'b'])
  })

  it('marks nothing when every name is different, and never an unnamed card', () => {
    expect(
      ambiguousFingerprints([named('a', 'x'), named('b', 'y'), named('c', undefined), named('d', undefined)]).size
    ).toBe(0)
  })

  it('counts only the cards it is given, so a name that appears once among the visible ones needs no suffix', () => {
    expect(ambiguousFingerprints([named('a', 'x')]).size).toBe(0)
  })
})
