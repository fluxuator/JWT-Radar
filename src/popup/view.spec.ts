import { statusOf } from './view'

const ALLOWED = { authorized: true, paused: false, origin: 'https://example.com', tokens: [] }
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
    expect(statusOf({ ...ALLOWED, paused: true, tokens: [TOKEN] })).toBe('paused')
  })

  it('asks for a reload while an allowed site has no token yet', () => {
    expect(statusOf(ALLOWED)).toBe('reload')
  })

  it('is on once a token has been read', () => {
    expect(statusOf({ ...ALLOWED, tokens: [TOKEN] })).toBe('on')
  })
})
