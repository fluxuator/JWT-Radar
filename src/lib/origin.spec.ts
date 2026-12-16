import {
  MAX_PORT_RANGE,
  newRelatedOrigins,
  normalizeRelatedHost,
  originOf,
  originPattern,
  patternToOrigin,
  relatedInputError,
  relatedOriginsFor,
} from './origin'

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

  it('turns a bare localhost with a port into an http origin', () => {
    expect(normalizeRelatedHost('localhost:8002')).toBe('http://localhost:8002')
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

describe('relatedOriginsFor', () => {
  it('gives one origin for a single host', () => {
    expect(relatedOriginsFor('api.example.com')).toEqual(['https://api.example.com'])
  })

  it('expands a dash range into one origin per port, both ends included', () => {
    expect(relatedOriginsFor('localhost:8000-8002')).toEqual([
      'http://localhost:8000',
      'http://localhost:8001',
      'http://localhost:8002',
    ])
  })

  it('accepts a colon between the ends and brackets around the range', () => {
    expect(relatedOriginsFor('localhost:[8002:8005]')).toEqual([
      'http://localhost:8002',
      'http://localhost:8003',
      'http://localhost:8004',
      'http://localhost:8005',
    ])
  })

  it('keeps an explicit scheme for every port in the range', () => {
    expect(relatedOriginsFor('https://api.example.com:9000-9001')).toEqual([
      'https://api.example.com:9000',
      'https://api.example.com:9001',
    ])
  })

  it('refuses a range larger than the limit', () => {
    expect(relatedOriginsFor(`localhost:8000-${8000 + MAX_PORT_RANGE}`)).toEqual([])
    expect(relatedOriginsFor(`localhost:8000-${8000 + MAX_PORT_RANGE - 1}`)).toHaveLength(MAX_PORT_RANGE)
  })

  it('refuses reversed, out-of-range and wildcard input', () => {
    expect(relatedOriginsFor('localhost:8005-8002')).toEqual([])
    expect(relatedOriginsFor('localhost:0-10')).toEqual([])
    expect(relatedOriginsFor('localhost:8000-70000')).toEqual([])
    expect(relatedOriginsFor('*.example.com:8000-8001')).toEqual([])
  })

  it('returns nothing for empty input', () => {
    expect(relatedOriginsFor('   ')).toEqual([])
  })
})

describe('newRelatedOrigins', () => {
  it('skips hosts already listed and the site itself', () => {
    expect(newRelatedOrigins('localhost:8000-8002', 'http://localhost:8001/*', ['http://localhost:8000'])).toEqual([
      'http://localhost:8002',
    ])
  })

  it('returns nothing when everything is already added', () => {
    expect(
      newRelatedOrigins('localhost:[8000:8001]', 'https://site.test/*', [
        'http://localhost:8000',
        'http://localhost:8001',
      ])
    ).toEqual([])
  })
})

describe('relatedInputError', () => {
  it('is empty for an empty field and for a valid host or range', () => {
    expect(relatedInputError('')).toBeNull()
    expect(relatedInputError('localhost:8000')).toBeNull()
    expect(relatedInputError('localhost:[8002:8005]')).toBeNull()
  })

  it('explains a wildcard instead of ignoring it', () => {
    expect(relatedInputError('localhost:800*')).toContain('Wildcards are not supported here')
    expect(relatedInputError('*.example.com')).toContain('Wildcards are not supported here')
  })

  it('explains an invalid host', () => {
    expect(relatedInputError('exa mple.com')).toContain('is not a valid host')
    expect(relatedInputError('bad host:8000-8001')).toContain('"bad host" is not a valid host')
  })

  it('explains a range that is reversed or too large', () => {
    expect(relatedInputError('localhost:8005-8002')).toContain('at most 50 ports')
    expect(relatedInputError('localhost:8000-8100')).toContain('at most 50 ports')
  })
})
