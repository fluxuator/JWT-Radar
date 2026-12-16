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

/** Most ports one range may name. A bigger range is refused, so one request never asks for a long list of ports. */
export const MAX_PORT_RANGE = 50

const PORT_RANGE = /^(.+):\[?(\d{1,5})[-:](\d{1,5})\]?$/

/**
 * Splits a port range such as "localhost:8000-8010" or "localhost:[8002:8005]" into its base and every port, both
 * ends included. Returns null when the input is not a range. A range that is reversed, outside 1..65535 or longer
 * than MAX_PORT_RANGE gives an empty port list, so the caller can refuse it.
 */
export function splitPortRange(input: string): { base: string; ports: number[] } | null {
  const range = PORT_RANGE.exec(input.trim())

  if (!range) {
    return null
  }

  const [, base, startText, endText] = range
  const start = Number(startText)
  const end = Number(endText)

  if (start < 1 || end > 65535 || start > end || end - start + 1 > MAX_PORT_RANGE) {
    return { base, ports: [] }
  }

  return { base, ports: Array.from({ length: end - start + 1 }, (_, index) => start + index) }
}

/**
 * Origins a Related hosts entry stands for. A single host gives one origin. A port range (see splitPortRange) gives
 * one origin per port, in a single request. Returns [] for input that is invalid, wildcard or too large.
 */
export function relatedOriginsFor(input: string): string[] {
  const range = splitPortRange(input)

  if (range === null) {
    const origin = normalizeRelatedHost(input)

    return origin === null ? [] : [origin]
  }

  const host = normalizeRelatedHost(range.base)

  if (host === null || range.ports.length === 0) {
    return []
  }

  const origins = new Set<string>()

  for (const port of range.ports) {
    const origin = originOf(`${host}:${port}`)

    if (origin !== null) {
      origins.add(origin)
    }
  }

  return [...origins]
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
    return 'Wildcards are not supported here. Write one host, or a port range such as localhost:[8000:8010].'
  }

  const range = splitPortRange(trimmed)

  if (range === null) {
    return normalizeRelatedHost(trimmed) === null ? `"${trimmed}" is not a valid host.` : null
  }
  if (normalizeRelatedHost(range.base) === null) {
    return `"${range.base}" is not a valid host.`
  }
  if (range.ports.length === 0) {
    return `A port range can have at most ${MAX_PORT_RANGE} ports, and its start must not be after its end.`
  }

  return null
}

/** The origins from `input` that are not yet listed for `site`, and not the site itself. */
export function newRelatedOrigins(input: string, site: string, related: string[]): string[] {
  return relatedOriginsFor(input).filter((origin) => !related.includes(origin) && originPattern(origin) !== site)
}
