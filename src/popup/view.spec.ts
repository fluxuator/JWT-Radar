import { statusOf } from './view'

const ALLOWED = {
  authorized: true,
  paused: false,
  origin: 'https://example.com',
  needsReload: true,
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
    expect(statusOf({ ...ALLOWED, paused: true, tokens: [TOKEN] })).toBe('paused')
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
