import { coveringGrant, includedGrants, isPausedFor, isSamePattern, isWithinPattern, within } from './match-pattern'
import { parseSitePattern, parseSitePatterns, withoutPath } from './site-pattern'

function pattern(input: string): string {
  const result = parseSitePattern(input)

  if (!result.ok) {
    throw new Error(`expected ${input} to parse, got: ${result.error}`)
  }

  return result.pattern
}

function rejection(input: string): string {
  const result = parseSitePattern(input)

  if (result.ok) {
    throw new Error(`expected ${input} to be rejected, got ${result.pattern}`)
  }

  return result.error
}

describe('parseSitePattern: accepted Chrome match patterns', () => {
  it.each([
    ['https://example.com/*', 'https://example.com/*'],
    ['*://example.com/*', '*://example.com/*'],
    ['https://*.example.com/*', 'https://*.example.com/*'],
    ['*://localhost/*', '*://localhost/*'],
    ['http://127.0.0.1/*', 'http://127.0.0.1/*'],
  ])('keeps %s as %s', (input, expected) => {
    const result = parseSitePattern(input)

    expect(result.ok && result.pattern).toBe(expected)
    expect(result.ok && result.notes).toEqual([])
  })
})

describe('parseSitePattern: normalization of ordinary input', () => {
  it('turns a bare hostname into an HTTPS-only pattern and says so', () => {
    const result = parseSitePattern('example.com')

    expect(result.ok && result.pattern).toBe('https://example.com/*')
    expect(result.ok && result.notes.join(' ')).toContain('HTTPS only')
  })

  it('turns a URL into its host and drops the path with a note', () => {
    const result = parseSitePattern('https://example.com/app/login?next=1')

    expect(result.ok && result.pattern).toBe('https://example.com/*')
    expect(result.ok && result.notes.join(' ')).toContain('Paths are ignored')
  })

  it('keeps a non-default port, because Chrome grants are port-specific', () => {
    const result = parseSitePattern('http://localhost:3000/login')

    expect(result.ok && result.pattern).toBe('http://localhost:3000/*')
    expect(result.ok && result.notes).toEqual(['Paths are ignored. A host permission covers the whole host.'])
  })

  it('drops the default port with a note, since it is implied', () => {
    const result = parseSitePattern('https://example.com:443')

    expect(result.ok && result.pattern).toBe('https://example.com/*')
    expect(result.ok && result.notes.join(' ')).toContain('default for https')
  })

  it('keeps a port on a wildcard host', () => {
    expect(pattern('https://*.example.com:8443')).toBe('https://*.example.com:8443/*')
  })

  it('rejects a port with the all-schemes pattern, which Chrome does not accept', () => {
    expect(rejection('*://localhost:8765/*')).toContain('Chrome accepts ports only with http:// or https://')
  })

  it('rejects ports that are not numbers from 1 to 65535', () => {
    expect(rejection('https://example.com:70000')).toContain('A port must be a number from 1 to 65535')
    expect(rejection('https://example.com:abc')).toContain('A port must be a number from 1 to 65535')
    expect(rejection('https://example.com:0')).toContain('A port must be a number from 1 to 65535')
    expect(rejection('https://example.com:')).toContain('A port must be a number from 1 to 65535')
  })

  it('lowercases scheme and host', () => {
    expect(pattern('HTTPS://Example.COM/*')).toBe('https://example.com/*')
  })

  it('defaults localhost without a scheme to HTTP, with a port', () => {
    const result = parseSitePattern('localhost:8002')

    expect(result.ok && result.pattern).toBe('http://localhost:8002/*')
    expect(result.ok && result.notes.join(' ')).toContain('uses HTTP for localhost')
  })

  it('defaults localhost without a scheme or port to HTTP', () => {
    expect(pattern('localhost')).toBe('http://localhost/*')
  })

  it('keeps HTTPS as the default for other hosts, even with a local-looking name', () => {
    expect(pattern('example.com:8443')).toBe('https://example.com:8443/*')
    expect(pattern('localhost.example.com')).toBe('https://localhost.example.com/*')
  })

  it('keeps an explicit scheme for localhost', () => {
    expect(pattern('https://localhost:8443')).toBe('https://localhost:8443/*')
  })

  it('treats a leading *. without a scheme as a wildcard over HTTPS', () => {
    expect(pattern('*.example.com')).toBe('https://*.example.com/*')
  })

  it('converts non-ASCII hostnames to punycode and says so', () => {
    const result = parseSitePattern('https://bücher.de')

    expect(result.ok && result.pattern).toBe('https://xn--bcher-kva.de/*')
    expect(result.ok && result.notes.join(' ')).toContain('JWT Radar uses xn--')
  })

  it('accepts a trailing slash without adding a path note', () => {
    const result = parseSitePattern('https://example.com/')

    expect(result.ok && result.pattern).toBe('https://example.com/*')
    expect(result.ok && result.notes).toEqual([])
  })
})

describe('parseSitePattern: rejected input with specific messages', () => {
  it('asks for input when empty', () => {
    expect(rejection('   ')).toContain('Enter a website')
  })

  it('rejects unsupported schemes', () => {
    expect(rejection('ftp://example.com/*')).toContain('ftp:// scheme is not supported')
    expect(rejection('file:///tmp/x')).toContain('file:// scheme is not supported')
    expect(rejection('chrome-extension://abc/*')).toContain('not supported')
  })

  it('rejects an all-sites pattern', () => {
    expect(rejection('*://*/*')).toContain('You cannot allow all websites')
    expect(rejection('*')).toContain('You cannot allow all websites')
  })

  it('rejects partial hostname wildcards', () => {
    expect(rejection('*example.com')).toContain('Partial wildcards')
    expect(rejection('example.*')).toContain('Partial wildcards')
    expect(rejection('https://*.*.example.com/*')).toContain('Partial wildcards')
  })

  it('rejects whitespace, user names, IPv6 and trailing dots', () => {
    expect(rejection('exa mple.com')).toContain('spaces')
    expect(rejection('https://user@example.com')).toContain('user names')
    expect(rejection('https://[::1]')).toContain('IPv6')
    expect(rejection('example.com.')).toContain('trailing dot')
  })

  it('asks for a hostname after the scheme', () => {
    expect(rejection('https://')).toContain('Enter a hostname')
  })

  it('rejects hostnames that the URL parser would rewrite or cannot read', () => {
    expect(rejection('https://0x7f.1')).toContain('not a valid hostname')
    expect(rejection('https://exa%2Fmple.com')).toContain('not a valid hostname')
  })

  it('rejects a scheme-like prefix that is not at the start', () => {
    expect(rejection('example.com/path://x')).toContain('Start the address with a scheme')
  })
})

describe('within: containment between patterns', () => {
  const site = (input: string) => {
    const result = parseSitePattern(input)

    if (!result.ok) {
      throw new Error(result.error)
    }

    return result.site
  }

  it('a wildcard covers the apex and every subdomain', () => {
    expect(within(site('https://example.com'), site('https://*.example.com'))).toBe(true)
    expect(within(site('https://a.example.com'), site('https://*.example.com'))).toBe(true)
    expect(within(site('https://*.a.example.com'), site('https://*.example.com'))).toBe(true)
  })

  it('an exact host does not cover its subdomains or a wildcard over it', () => {
    expect(within(site('https://a.example.com'), site('https://example.com'))).toBe(false)
    expect(within(site('https://*.example.com'), site('https://example.com'))).toBe(false)
  })

  it('does not match a different domain that merely ends with the same letters', () => {
    expect(within(site('https://notexample.com'), site('https://*.example.com'))).toBe(false)
  })

  it('a * scheme covers http and https, a single scheme covers only itself', () => {
    expect(within(site('https://example.com'), site('*://example.com'))).toBe(true)
    expect(within(site('*://example.com'), site('https://example.com'))).toBe(false)
    expect(within(site('http://example.com'), site('https://example.com'))).toBe(false)
  })
})

describe('ports in containment', () => {
  it('a grant for one port does not cover another port or the default port', () => {
    expect(isWithinPattern('http://localhost:8766', 'http://localhost:8765/*')).toBe(false)
    expect(isWithinPattern('http://localhost', 'http://localhost:8765/*')).toBe(false)
    expect(isWithinPattern('http://localhost:8765', 'http://localhost/*')).toBe(false)
  })

  it('a grant for the same port covers it, whatever the path', () => {
    expect(isWithinPattern('http://localhost:8765/api/*', 'http://localhost:8765/*')).toBe(true)
    expect(isWithinPattern('http://localhost:8765', 'http://localhost:8765/*')).toBe(true)
  })

  it('a wildcard with a port covers subdomains on that port only', () => {
    expect(isWithinPattern('https://a.example.com:8443', 'https://*.example.com:8443/*')).toBe(true)
    expect(isWithinPattern('https://a.example.com', 'https://*.example.com:8443/*')).toBe(false)
  })

  it('the default port matches a portless grant, so both forms compare equal', () => {
    expect(isSamePattern('https://example.com:443', ['https://example.com/*'])).toBe(true)
  })
})

describe('isWithinPattern and origins', () => {
  it('accepts origins as targets', () => {
    expect(isWithinPattern('https://a.example.com', 'https://*.example.com/*')).toBe(true)
    expect(isWithinPattern('http://a.example.com', 'https://*.example.com/*')).toBe(false)
  })

  it('returns false for invalid input instead of throwing', () => {
    expect(isWithinPattern('ftp://x', 'https://*.example.com/*')).toBe(false)
    expect(isWithinPattern('https://a.test', 'not a pattern')).toBe(false)
  })
})

describe('coveringGrant and overlapping permissions', () => {
  it('prefers the exact host over a wildcard that also covers it', () => {
    const grants = ['https://*.example.com/*', 'https://a.example.com/*']

    expect(coveringGrant('https://a.example.com', grants)).toBe('https://a.example.com/*')
  })

  it('finds the wildcard for a subdomain that has no exact grant', () => {
    expect(coveringGrant('https://b.example.com', ['https://*.example.com/*'])).toBe('https://*.example.com/*')
  })

  it('reports no cover when nothing matches', () => {
    expect(coveringGrant('https://other.test', ['https://example.com/*'])).toBeUndefined()
  })

  it('lists narrower grants that a new wildcard would include', () => {
    const grants = ['https://a.example.com/*', 'https://other.test/*']

    expect(includedGrants('https://*.example.com/*', grants)).toEqual(['https://a.example.com/*'])
  })
})

describe('duplicate detection', () => {
  it('treats differently written but equal input as the same pattern', () => {
    expect(isSamePattern('example.com', ['https://example.com/*'])).toBe(true)
    expect(isSamePattern('HTTPS://EXAMPLE.COM/app', ['https://example.com/*'])).toBe(true)
  })

  it('does not treat a different scheme or wildcard as a duplicate', () => {
    expect(isSamePattern('http://example.com', ['https://example.com/*'])).toBe(false)
    expect(isSamePattern('*.example.com', ['https://example.com/*'])).toBe(false)
  })

  it('never reports a rejected input as a duplicate', () => {
    expect(isSamePattern('*example.com', ['https://*example.com/*'])).toBe(false)
  })
})

describe('isPausedFor', () => {
  it('pauses only the targets inside the paused entry', () => {
    expect(isPausedFor(['https://example.com'], 'https://example.com/*')).toBe(true)
    expect(isPausedFor(['https://example.com'], 'https://sub.example.com')).toBe(false)
  })

  it('a paused wildcard pauses every subdomain it covers', () => {
    expect(isPausedFor(['https://*.example.com/*'], 'https://a.example.com')).toBe(true)
  })

  it('is false when nothing is paused', () => {
    expect(isPausedFor([], 'https://example.com')).toBe(false)
  })
})

describe(withoutPath, () => {
  it.each([
    ['https://hub.example.com/br', 'https://hub.example.com/*'],
    ['https://hub.example.com/app/login?next=1', 'https://hub.example.com/*'],
    ['example.com/app', 'https://example.com/*'],
    ['http://localhost:3000/login', 'http://localhost:3000/*'],
  ])('cuts the path of %s', (input, expected) => {
    expect(withoutPath(input)).toBe(expected)
  })

  it.each(['https://example.com', 'https://example.com/', 'https://example.com/*', 'example.com', '', 'https://'])(
    'leaves %j as it is, because there is no path to cut',
    (input) => {
      expect(withoutPath(input)).toBeNull()
    }
  )
})

describe('parseSitePatterns', () => {
  it('gives one pattern for a single website', () => {
    const result = parseSitePatterns('https://example.com')

    expect(result.ok && result.patterns).toEqual(['https://example.com/*'])
  })

  it('rejects a range whose host cannot become a pattern', () => {
    expect(parseSitePatterns('*:8000-8001')).toMatchObject({ ok: false })
  })

  it('expands a port range into one pattern per port, HTTP for localhost', () => {
    const result = parseSitePatterns('localhost:8002-8004')

    expect(result.ok && result.patterns).toEqual([
      'http://localhost:8002/*',
      'http://localhost:8003/*',
      'http://localhost:8004/*',
    ])
  })

  it('refuses a scheme inside a range, because the shortcut is host:start-end only', () => {
    expect(parseSitePatterns('https://dev.example.com:9000-9001')).toMatchObject({
      ok: false,
      error: 'Invalid port range. Use localhost:8000-8005.',
    })
  })

  it('reports a note once even though every port repeats it', () => {
    const result = parseSitePatterns('localhost:8000-8003')

    expect(result.ok && result.notes.filter((note) => note.startsWith('You gave no scheme'))).toHaveLength(1)
  })

  it('refuses a reversed or oversized range with a message', () => {
    expect(parseSitePatterns('localhost:8005-8002')).toMatchObject({ ok: false })
    expect(parseSitePatterns('localhost:8000-8100')).toMatchObject({ ok: false })
  })

  it('refuses a range whose base has a scheme Chrome cannot use with ports', () => {
    const result = parseSitePatterns('*://localhost:8000-8001')

    expect(result.ok).toBe(false)
  })
})
