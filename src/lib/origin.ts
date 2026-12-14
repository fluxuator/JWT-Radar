/** Origin of an http(s) URL such as "https://example.com:8443", or null for any other URL. */
export function originOf(url: string | undefined | null): string | null {
  if (!url) {
    return null
  }
  try {
    const parsed = new URL(url)

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }

    return parsed.origin
  } catch {
    return null
  }
}

/** Chrome permission pattern for one origin. Matches that origin only, not its subdomains. */
export function originPattern(origin: string): string {
  return `${origin}/*`
}

/** Inverse of originPattern. Returns null for patterns that are not single-origin. */
export function patternToOrigin(pattern: string): string | null {
  if (!pattern.endsWith('/*')) {
    return null
  }

  const origin = pattern.slice(0, -2)

  if (origin.includes('*')) {
    return null
  }

  return originOf(origin) === origin ? origin : null
}

/**
 * Turns user input such as "api.example.com" or "https://auth.example.com/login" into an exact origin.
 * Wildcards are rejected: a related host is one exact origin, never a whole domain.
 */
export function normalizeRelatedHost(input: string): string | null {
  const trimmed = input.trim()

  if (!trimmed || trimmed.includes('*')) {
    return null
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`

  return originOf(withScheme)
}
