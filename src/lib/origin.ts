import { parsePortRange, rangePorts } from './port-range'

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
 * Scheme used when the user writes no scheme. Local development servers run over plain HTTP, so localhost gets
 * http; every other host gets https. `host` is a bare hostname, without port or path.
 */
export function defaultSchemeFor(host: string): 'http' | 'https' {
  return host.toLowerCase() === 'localhost' ? 'http' : 'https'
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

  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `${defaultSchemeFor(trimmed.split(/[/:?#]/)[0])}://${trimmed}`

  return originOf(withScheme)
}

/**
 * Origins a Related hosts entry stands for. A single host gives one origin. A port range (see port-range.ts) gives
 * one origin per port. Returns [] for input that is invalid, wildcard or too large.
 */
export function relatedOriginsFor(input: string): string[] {
  const parsed = parsePortRange(input)

  if (parsed.kind === 'none') {
    const origin = normalizeRelatedHost(input)

    return origin === null ? [] : [origin]
  }
  if (parsed.kind === 'error') {
    return []
  }

  const host = normalizeRelatedHost(parsed.range.host)

  if (host === null) {
    return []
  }

  return rangePorts(parsed.range)
    .map((port) => originOf(`${host}:${port}`))
    .filter((origin): origin is string => origin !== null)
}

/**
 * Why a Related hosts entry cannot be added, or null when it can (or when the field is empty). Shown under the field,
 * so a refused entry never looks like a button that does nothing.
 */
export function relatedInputError(input: string): string | null {
  const trimmed = input.trim()

  if (trimmed === '') {
    return null
  }
  if (trimmed.includes('*')) {
    return 'Wildcards are not supported here. Write one host, or a port range such as localhost:8000-8005.'
  }

  const parsed = parsePortRange(trimmed)

  if (parsed.kind === 'error') {
    return parsed.message
  }
  if (parsed.kind === 'range') {
    return normalizeRelatedHost(parsed.range.host) === null ? 'Enter a valid hostname or URL.' : null
  }

  return normalizeRelatedHost(trimmed) === null ? 'Enter a valid hostname or URL.' : null
}

/** The origins from `input` that are not yet listed for `site`, and not the site itself. */
export function newRelatedOrigins(input: string, site: string, related: string[]): string[] {
  const seen = new Set(related)

  return relatedOriginsFor(input).filter((origin) => !seen.has(origin) && originPattern(origin) !== site)
}
