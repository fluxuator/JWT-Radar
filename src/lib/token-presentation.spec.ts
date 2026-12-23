import { TokenListItem } from './messages'
import { presentWithFingerprint } from './token-presentation'

const base: TokenListItem = {
  token: 'a.b.c',
  sources: ['local-storage'],
  names: [],
  firstSeen: 1,
  lastSeen: 2,
}

describe('presentWithFingerprint', () => {
  it('names a token by its short fingerprint when it has no key name', () => {
    expect(presentWithFingerprint(base, '0123456789abcdef')).toEqual({
      fingerprint: '0123456789abcdef',
      title: 'Token 01234567',
      secondary: 'Local storage',
      sources: 'Local storage',
      short: '01234567',
      keyName: undefined,
    })
  })

  it('uses the storage key as the title and keeps the fingerprint as the secondary line', () => {
    const named = {
      ...base,
      names: ['  auth.token  '],
      sources: ['local-storage', 'cookie'],
    } as TokenListItem

    expect(presentWithFingerprint(named, '0123456789abcdef')).toMatchObject({
      title: 'auth.token',
      secondary: '01234567 · Local storage, Cookies',
    })
  })

  it('ignores blank key names', () => {
    const blank = { ...base, names: ['', '   '] }

    expect(presentWithFingerprint(blank, 'fedcba9876543210').title).toBe('Token fedcba98')
  })
})
