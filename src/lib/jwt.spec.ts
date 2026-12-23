import { Temporal } from 'temporal-polyfill'

import { claimTimes, decodeBase64Url, expiryState, looksLikeJwt, MAX_TOKEN_LENGTH, parseJwt } from './jwt'

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url')
const makeToken = (header: unknown, payload: unknown, signature = 'c2ln'): string =>
  `${encode(header)}.${encode(payload)}.${signature}`

const NOW_MS = Temporal.Instant.from('2026-12-13T12:00:00Z').epochMilliseconds
const inSeconds = (offset: number): number => Math.trunc(NOW_MS / 1000) + offset

describe('parseJwt', () => {
  it('parses a valid token', () => {
    const token = makeToken({ alg: 'HS256', typ: 'JWT' }, { sub: '42' })
    const parsed = parseJwt(token)

    expect(parsed?.header).toEqual({ alg: 'HS256', typ: 'JWT' })
    expect(parsed?.payload).toEqual({ sub: '42' })
    expect(parsed?.raw).toBe(token)
  })

  it('drops a payload that is valid JSON but not an object', () => {
    const token = 'eyJhbGciOiJIUzI1NiJ9.MTIz.sig'

    expect(parseJwt(token)).toBeNull()
  })

  it('drops a header without a string alg', () => {
    expect(parseJwt(makeToken({ typ: 'JWT' }, { sub: '1' }))).toBeNull()
    expect(parseJwt(makeToken({ alg: 7 }, { sub: '1' }))).toBeNull()
  })

  it('drops an array as payload', () => {
    expect(parseJwt(makeToken({ alg: 'none' }, [1, 2]))).toBeNull()
  })

  it('accepts an empty signature segment', () => {
    expect(parseJwt(makeToken({ alg: 'none' }, { sub: '1' }, ''))).not.toBeNull()
  })
})

describe('looksLikeJwt', () => {
  it('rejects strings that do not start with eyJ', () => {
    expect(looksLikeJwt('abc.def.ghi')).toBe(false)
  })

  it('rejects the wrong number of segments', () => {
    expect(looksLikeJwt('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0')).toBe(false)
  })

  it('rejects characters outside base64url', () => {
    expect(looksLikeJwt('eyJhbGci+OiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig')).toBe(false)
  })

  it('rejects oversized candidates', () => {
    const oversized = `eyJ${'a'.repeat(MAX_TOKEN_LENGTH)}.b.c`

    expect(looksLikeJwt(oversized)).toBe(false)
  })
})

describe('decodeBase64Url', () => {
  it('maps - and _ like + and /', () => {
    expect(decodeBase64Url('Pj4-')).toBe('>>>')
    expect(decodeBase64Url('Pz8_')).toBe('???')
  })

  it('accepts a segment without padding', () => {
    expect(decodeBase64Url(Buffer.from('ab').toString('base64url'))).toBe('ab')
  })

  it('throws on invalid characters', () => {
    expect(() => decodeBase64Url('abc+def')).toThrow(SyntaxError)
  })

  it('throws on invalid UTF-8', () => {
    expect(() => decodeBase64Url(Buffer.from([0xff, 0xfe]).toString('base64url'))).toThrow()
  })
})

describe('claimTimes and expiryState', () => {
  it('maps exp, iat and nbf to instants and ignores non-numeric claims', () => {
    const times = claimTimes({
      exp: inSeconds(60),
      iat: 'soon',
      nbf: inSeconds(-60),
    })

    expect(times.exp?.epochMilliseconds).toBe(inSeconds(60) * 1000)
    expect(times.iat).toBeUndefined()
    expect(times.nbf?.epochMilliseconds).toBe(inSeconds(-60) * 1000)
  })

  it('reports valid for a future exp', () => {
    expect(expiryState({ exp: inSeconds(3600) }, NOW_MS)).toBe('valid')
  })

  it('reports expired for a past exp', () => {
    expect(expiryState({ exp: inSeconds(-1) }, NOW_MS)).toBe('expired')
  })

  it('reports none when there is no exp, never expired', () => {
    expect(expiryState({ sub: 'x' }, NOW_MS)).toBe('none')
  })

  it('reports not-yet-valid when nbf is in the future', () => {
    expect(expiryState({ nbf: inSeconds(120), exp: inSeconds(3600) }, NOW_MS)).toBe('not-yet-valid')
  })
})
