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
    expect(describeExpiry(tokenWith({ sub: 'alice' }), NOW)).toEqual({ status: 'none', text: 'No expiry claim' })
  })

  it('reports a non-numeric exp as invalid instead of guessing', () => {
    const view = describeExpiry(tokenWith({ exp: 'tomorrow' }), NOW)

    expect(view.status).toBe('invalid')
    expect(view.text).toBe('Expiry claim is not a valid time')
  })

  it('reports input that is not a JWT as invalid', () => {
    expect(describeExpiry('not-a-token', NOW)).toEqual({ status: 'invalid', text: 'Not a JWT' })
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
})
