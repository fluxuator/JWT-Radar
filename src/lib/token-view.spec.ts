import { describeExpiry, EXPIRING_SOON_MS } from './token-view'

const NOW = Date.UTC(2026, 11, 13, 12, 0, 0)

function base64url(value: string): string {
  return Buffer.from(value).toString('base64url')
}

/** Synthetic token: only the payload matters here. The signature is a placeholder. */
function tokenWith(payload: Record<string, unknown>): string {
  return `${base64url('{"alg":"HS256","typ":"JWT"}')}.${base64url(JSON.stringify(payload))}.c2ln`
}

const seconds = (ms: number): number => Math.floor((NOW + ms) / 1000)

describe('describeExpiry', () => {
  it('gives the exact exp time with its time zone for a tooltip', () => {
    const view = describeExpiry(tokenWith({ exp: seconds(2 * 60 * 60 * 1000) }), NOW, 'Europe/Berlin')

    expect(view.exact).toBe('Expires 2026-12-13 15:00:00 (Europe/Berlin, UTC+01:00)')
  })

  it('says Expired in the exact time of an expired token, and has none without an exp claim', () => {
    expect(describeExpiry(tokenWith({ exp: seconds(-60_000) }), NOW, 'UTC').exact).toBe(
      'Expired 2026-12-13 11:59:00 (UTC, UTC+00:00)'
    )
    expect(describeExpiry(tokenWith({ sub: 'a' }), NOW).exact).toBeUndefined()
  })

  it('uses normal status when exp is far away', () => {
    const view = describeExpiry(tokenWith({ exp: seconds(2 * 60 * 60 * 1000) }), NOW)

    expect(view.status).toBe('normal')
    expect(view.text).toContain('Expires')
  })

  it('uses expiring status inside the documented threshold', () => {
    expect(describeExpiry(tokenWith({ exp: seconds(3 * 60 * 1000) }), NOW).status).toBe('expiring')
  })

  it('treats exactly the threshold as normal, and one second less as expiring', () => {
    expect(describeExpiry(tokenWith({ exp: seconds(EXPIRING_SOON_MS) }), NOW).status).toBe('normal')
    expect(describeExpiry(tokenWith({ exp: seconds(EXPIRING_SOON_MS - 1000) }), NOW).status).toBe('expiring')
  })

  it('reports expired with an explicit time', () => {
    const view = describeExpiry(tokenWith({ exp: seconds(-15 * 60 * 1000) }), NOW)

    expect(view.status).toBe('expired')
    expect(view.text).toMatch(/^Expired /)
  })

  it('reports a future nbf as pending', () => {
    const view = describeExpiry(tokenWith({ nbf: seconds(10 * 60 * 1000), exp: seconds(60 * 60 * 1000) }), NOW)

    expect(view.status).toBe('pending')
  })

  it('reports a token without exp as none, with a descriptive label', () => {
    expect(describeExpiry(tokenWith({ sub: 'alice' }), NOW)).toEqual({
      status: 'none',
      text: 'Never expires',
      short: 'Never expires',
      detail: 'Never expires: the token has no exp claim',
    })
  })

  it('reports a non-numeric exp as invalid instead of guessing', () => {
    const view = describeExpiry(tokenWith({ exp: 'tomorrow' }), NOW)

    expect(view.status).toBe('invalid')
    expect(view.text).toBe('Expiry claim is not a valid time')
  })

  it('reports input that is not a JWT as invalid', () => {
    expect(describeExpiry('not-a-token', NOW)).toEqual({
      status: 'invalid',
      text: 'Not a JWT',
      short: 'Not a JWT',
      detail: 'Not a JWT',
    })
  })

  it('never claims the token is valid or authentic', () => {
    const texts = [
      describeExpiry(tokenWith({ exp: seconds(60 * 60 * 1000) }), NOW).text,
      describeExpiry(tokenWith({}), NOW).text,
    ]

    for (const text of texts) {
      expect(text.toLowerCase()).not.toContain('valid token')
      expect(text.toLowerCase()).not.toContain('authentic')
    }
  })

  describe('short wording and tooltip', () => {
    const view = (offsetMs: number, zone = 'UTC') => describeExpiry(tokenWith({ exp: seconds(offsetMs) }), NOW, zone)

    it('labels a valid token Expires in one unit, days, hours or minutes', () => {
      expect(view(4 * 24 * 60 * 60 * 1000).short).toBe('Expires in 4 days')
      expect(view(2 * 60 * 60 * 1000 + 30 * 60 * 1000).short).toBe('Expires in 2 h')
      expect(view(5 * 60 * 1000 + 1000).short).toBe('Expires in 5 min')
    })

    it('keeps the status thresholds unchanged by the short wording', () => {
      expect(view(3 * 60 * 1000).status).toBe('expiring')
      expect(view(3 * 60 * 1000).short).toBe('Expires in 3 min')
      expect(view(EXPIRING_SOON_MS).status).toBe('normal')
    })

    it('says Expired and Never expires in short form', () => {
      expect(view(-15 * 60 * 1000).short).toBe('Expired')
      expect(describeExpiry(tokenWith({ sub: 'alice' }), NOW).short).toBe('Never expires')
    })

    it('puts the exact local time of exp in the tooltip, in the given time zone', () => {
      expect(view(2 * 60 * 60 * 1000).detail).toBe('Expires in 2 h (2026-12-13 14:00)')
      expect(view(2 * 60 * 60 * 1000, 'Asia/Tokyo').detail).toBe('Expires in 2 h (2026-12-13 23:00)')
      expect(view(-15 * 60 * 1000).detail).toBe('Expired 15 min ago (2026-12-13 11:45)')
    })

    it('has no timestamp to give for a token without exp or one that is not a JWT', () => {
      expect(describeExpiry(tokenWith({}), NOW).detail).toBe('Never expires: the token has no exp claim')
      expect(describeExpiry('not-a-token', NOW).detail).toBe('Not a JWT')
    })
  })
})
