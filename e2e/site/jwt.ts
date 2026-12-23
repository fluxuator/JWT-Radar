/**
 * Synthetic JWTs for the test site. The signature is a fixed dummy string, so these are not credentials of anything.
 * Expiry is relative to the time the site starts, so "active" and "expired" stay true on every run.
 */

const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url')

export function makeJwt(claims: Record<string, unknown>): string {
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.e2e-dummy-signature`
}

const HOUR = 3600
const DAY = 24 * HOUR

export interface SiteTokens {
  /** Sent as an Authorization header by the page. */
  header: string
  /** Active, in localStorage under access_token. */
  local: string
  /** Active, in sessionStorage under session_jwt. */
  session: string
  /** Expired, in a cookie named sid. */
  cookieExpired: string
  /** Expired, in localStorage under old_refresh. */
  localExpired: string
}

export function siteTokens(nowSeconds = Math.floor(Date.now() / 1000)): SiteTokens {
  const make = (sub: string, offset: number) =>
    makeJwt({
      sub,
      iat: nowSeconds - DAY,
      exp: nowSeconds + offset,
    })

  return {
    header: make('e2e-header', 2 * DAY),
    local: make('e2e-local', HOUR),
    session: make('e2e-session', 3 * HOUR),
    cookieExpired: make('e2e-cookie-expired', -DAY),
    localExpired: make('e2e-local-expired', -2 * HOUR),
  }
}
