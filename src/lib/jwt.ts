import { Temporal } from 'temporal-polyfill'

export type JsonObject = Record<string, unknown>

export interface ParsedJwt {
  raw: string
  header: JsonObject
  payload: JsonObject
  signature: string
}

export type ExpiryState = 'none' | 'valid' | 'expired' | 'not-yet-valid'

export interface ClaimTimes {
  exp?: Temporal.Instant
  iat?: Temporal.Instant
  nbf?: Temporal.Instant
}

export const MAX_TOKEN_LENGTH = 16 * 1024

const SEGMENT = /^[A-Za-z0-9_-]+$/
const SIGNATURE = /^[A-Za-z0-9_-]*$/

export function looksLikeJwt(candidate: string): boolean {
  if (candidate.length > MAX_TOKEN_LENGTH || !candidate.startsWith('eyJ')) {
    return false
  }

  const parts = candidate.split('.')

  return parts.length === 3 && SEGMENT.test(parts[0]) && SEGMENT.test(parts[1]) && SIGNATURE.test(parts[2])
}

export function decodeBase64Url(segment: string): string {
  if (!SIGNATURE.test(segment)) {
    throw new SyntaxError('Invalid base64url segment')
  }

  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  let binary: string

  try {
    binary = atob(padded)
  } catch {
    throw new SyntaxError('Invalid base64url segment')
  }

  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))

  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

const isJsonObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function decodeObject(segment: string): JsonObject | null {
  try {
    const value: unknown = JSON.parse(decodeBase64Url(segment))

    return isJsonObject(value) ? value : null
  } catch {
    return null
  }
}

/** Returns null unless the shape is a JWT: JSON object header with a string alg, JSON object payload. */
export function parseJwt(candidate: string): ParsedJwt | null {
  if (!looksLikeJwt(candidate)) {
    return null
  }

  const [headerSegment, payloadSegment, signature] = candidate.split('.')
  const header = decodeObject(headerSegment)
  const payload = decodeObject(payloadSegment)

  if (!header || !payload || typeof header.alg !== 'string') {
    return null
  }

  return {
    raw: candidate,
    header,
    payload,
    signature,
  }
}

function toInstant(value: unknown): Temporal.Instant | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined
  }
  try {
    return Temporal.Instant.fromEpochMilliseconds(Math.trunc(value * 1000))
  } catch {
    return undefined
  }
}

export function claimTimes(payload: JsonObject): ClaimTimes {
  return {
    exp: toInstant(payload.exp),
    iat: toInstant(payload.iat),
    nbf: toInstant(payload.nbf),
  }
}

export function expiryState(payload: JsonObject, nowMs: number): ExpiryState {
  const { exp, nbf } = claimTimes(payload)
  const now = Temporal.Instant.fromEpochMilliseconds(nowMs)

  if (exp && Temporal.Instant.compare(now, exp) >= 0) {
    return 'expired'
  }
  if (nbf && Temporal.Instant.compare(now, nbf) < 0) {
    return 'not-yet-valid'
  }

  return exp ? 'valid' : 'none'
}

const BASE64URL = /^[A-Za-z0-9_-]+$/

/**
 * True when the text has the shape of a JWT: three dot-separated base64url segments, with a header and a payload.
 * Only then is it coloured. Anything else is shown in the neutral text colour, so arbitrary text never looks like a token.
 * This checks the shape only: it does not decode, verify or repair the token.
 */
export function hasJwtShape(text: string): boolean {
  const parts = text.trim().split('.')

  return (
    parts.length === 3 &&
    parts.every((part, index) => (index === 2 ? part === '' || BASE64URL.test(part) : BASE64URL.test(part)))
  )
}
