import { normalizeRelatedHost, originOf, originPattern, patternToOrigin } from './origin'

describe('originOf', () => {
  it('returns the origin of an http(s) URL', () => {
    expect(originOf('https://a.test:8443/some/path?q=1')).toBe('https://a.test:8443')
  })

  it('drops the default port', () => {
    expect(originOf('https://a.test:443/x')).toBe('https://a.test')
  })

  it('returns null for non-web URLs', () => {
    expect(originOf('chrome://extensions')).toBeNull()
    expect(originOf('chrome-extension://abc/popup.html')).toBeNull()
  })

  it('returns null for missing or broken input', () => {
    expect(originOf(undefined)).toBeNull()
    expect(originOf('not a url')).toBeNull()
  })
})

describe('originPattern and patternToOrigin', () => {
  it('builds a single-origin pattern', () => {
    expect(originPattern('https://a.test')).toBe('https://a.test/*')
  })

  it('round-trips a pattern back to its origin', () => {
    expect(patternToOrigin(originPattern('https://a.test:8443'))).toBe('https://a.test:8443')
  })

  it('rejects broad patterns', () => {
    expect(patternToOrigin('<all_urls>')).toBeNull()
    expect(patternToOrigin('https://*.a.test/*')).toBeNull()
  })
})

describe('normalizeRelatedHost', () => {
  it('turns a bare host into an https origin', () => {
    expect(normalizeRelatedHost('api.example.com')).toBe('https://api.example.com')
  })

  it('keeps an explicit scheme and port and drops the path', () => {
    expect(normalizeRelatedHost('http://localhost:8080/api')).toBe('http://localhost:8080')
  })

  it('rejects wildcards', () => {
    expect(normalizeRelatedHost('*.example.com')).toBeNull()
  })

  it('rejects empty input', () => {
    expect(normalizeRelatedHost('   ')).toBeNull()
  })
})
