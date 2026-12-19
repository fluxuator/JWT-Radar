/**
 * Chrome host permission patterns: parsing, normalization and containment.
 *
 * Supported input is a subset of Chrome match patterns (https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns):
 *   https://example.com/*     HTTPS only
 *   *://example.com/*         HTTP and HTTPS
 *   https://*.example.com/*   the domain and its subdomains
 *   *://localhost/*           any local host, default port
 *   http://localhost:3000/*   one specific port (Chrome needs an explicit http or https scheme for ports)
 * Ordinary URLs and bare hostnames are accepted and normalized into the same form.
 * Paths are not part of a host permission, so they are dropped and reported as a note.
 * Ports are part of it: a grant for one port does not cover another port.
 */

import { defaultSchemeFor } from './origin'
import { parsePortRange, rangePorts } from './port-range'

type PatternScheme = 'http' | 'https' | '*'

export interface SitePattern {
  scheme: PatternScheme
  /** Hostname without the leading "*.". */
  host: string
  /** True for *.host, which covers the host itself and every subdomain. */
  wildcard: boolean
  /** Explicit non-default port, as written. Undefined means the scheme's default port. */
  port?: string
}

interface ParsedPattern {
  ok: true
  /** Normalized Chrome match pattern, always ending in /*. */
  pattern: string
  site: SitePattern
  /** Changes or assumptions the user should see before access is requested. */
  notes: string[]
}

interface RejectedPattern {
  ok: false
  error: string
}

export type PatternResult = ParsedPattern | RejectedPattern

const PATH_NOTE = 'Paths are ignored. A host permission covers the whole host.'

const SCHEME_PREFIX = /^([a-z*][a-z0-9+.-]*):\/\//i
const DEFAULT_PORT: Record<'http' | 'https', string> = { http: '80', https: '443' }

function reject(error: string): RejectedPattern {
  return { ok: false, error }
}

function formatPattern(site: SitePattern): string {
  const port = site.port === undefined ? '' : `:${site.port}`

  return `${site.scheme}://${site.wildcard ? '*.' : ''}${site.host}${port}/*`
}

/** Accepts a hostname in standard form. Non-ASCII names are converted to punycode by the URL parser. */
function normalizeHostname(host: string): { hostname: string; converted: boolean } | null {
  let hostname: string

  try {
    hostname = new URL(`https://${host}`).hostname
  } catch {
    return null
  }

  const ascii = [...host].every((char) => char.charCodeAt(0) < 128)

  // ASCII input must already be in standard form, so "0x7f.1" or "a%2Fb" are rejected instead of rewritten.
  if (ascii && hostname !== host) {
    return null
  }

  return { hostname, converted: !ascii }
}

/**
 * Parses user input into a normalized Chrome match pattern. Never throws.
 * Rejections carry a short message that the settings page shows inline.
 */
export function parseSitePattern(input: string): PatternResult {
  const raw = input.trim()

  if (raw === '') {
    return reject('Enter a website, such as example.com or https://example.com/*.')
  }
  if (/\s/.test(raw)) {
    return reject('Remove the spaces from the address.')
  }

  const notes: string[] = []
  let scheme: PatternScheme | undefined
  let rest = raw
  const schemeMatch = SCHEME_PREFIX.exec(raw)

  if (schemeMatch) {
    const name = schemeMatch[1].toLowerCase()

    if (name !== 'http' && name !== 'https' && name !== '*') {
      return reject(`The ${schemeMatch[1]}:// scheme is not supported. Use https://, http://, or *:// for both.`)
    }
    scheme = name
    rest = raw.slice(schemeMatch[0].length)
  } else if (raw.includes('://')) {
    return reject('Start the address with a scheme such as https://, http://, or *://.')
  }

  const slash = rest.indexOf('/')
  const authority = slash === -1 ? rest : rest.slice(0, slash)
  const path = slash === -1 ? '' : rest.slice(slash)

  if (authority.includes('@')) {
    return reject('Addresses with user names are not supported.')
  }
  if (authority.startsWith('[')) {
    return reject('IPv6 addresses are not supported yet.')
  }

  let hostPart = authority
  let port: string | undefined
  const portMatch = /:([^:]*)$/.exec(authority)

  if (portMatch) {
    hostPart = authority.slice(0, portMatch.index)

    const digits = portMatch[1]

    if (!/^\d{1,5}$/.test(digits) || Number(digits) < 1 || Number(digits) > 65535) {
      return reject('A port must be a number from 1 to 65535.')
    }
    if (scheme === '*') {
      return reject('Chrome accepts ports only with http:// or https://. Write the scheme you need.')
    }
    port = String(Number(digits))
  }
  if (path !== '' && path !== '/' && path !== '/*') {
    notes.push(PATH_NOTE)
  }

  if (hostPart === '*') {
    return reject('You cannot allow all websites at once. Add the websites you use one at a time.')
  }

  let host = hostPart.toLowerCase()
  let wildcard = false

  if (host.includes('*')) {
    if (!host.startsWith('*.') || host.slice(2).includes('*')) {
      return reject(
        'Wildcards only work as the first label, like *.example.com. Partial wildcards such as *example.com are not supported.'
      )
    }
    host = host.slice(2)
    wildcard = true
  }

  if (host === '') {
    return reject('Enter a hostname after the scheme, such as example.com.')
  }
  if (host.endsWith('.')) {
    return reject('Remove the trailing dot from the hostname.')
  }

  const hostname = normalizeHostname(host)

  if (!hostname) {
    return reject(`"${hostPart}" is not a valid hostname.`)
  }
  if (hostname.converted) {
    notes.push(`JWT Radar uses ${hostname.hostname} for matching.`)
  }

  if (scheme === undefined) {
    scheme = defaultSchemeFor(hostname.hostname)
    notes.push(
      scheme === 'http'
        ? 'You gave no scheme, so JWT Radar uses HTTP for localhost. Write https:// for HTTPS.'
        : 'You gave no scheme, so JWT Radar uses HTTPS only. Write *:// to include HTTP.'
    )
  }

  // The default port is implied, so it is dropped. Both forms match the same origin in the browser.
  if (port !== undefined && scheme !== '*' && DEFAULT_PORT[scheme] === port) {
    notes.push(`Port ${port} is the default for ${scheme}, so it is not part of the pattern.`)
    port = undefined
  }

  const site: SitePattern = { scheme, host: hostname.hostname, wildcard, ...(port === undefined ? {} : { port }) }

  return { ok: true, pattern: formatPattern(site), site, notes }
}

/**
 * Parses the Add field: one pattern, or a port range such as "localhost:8002-8005" that gives one pattern per port.
 * Each port goes through parseSitePattern, so every rule of a single pattern applies to every port.
 */
export function parseSitePatterns(input: string): { ok: true; patterns: string[]; notes: string[] } | RejectedPattern {
  const parsed = parsePortRange(input)

  if (parsed.kind === 'error') {
    return reject(parsed.message)
  }
  if (parsed.kind === 'none') {
    const single = parseSitePattern(input)

    return single.ok ? { ok: true, patterns: [single.pattern], notes: single.notes } : single
  }

  const patterns: string[] = []
  const notes = new Set<string>()

  for (const port of rangePorts(parsed.range)) {
    const result = parseSitePattern(`${parsed.range.host}:${port}`)

    if (!result.ok) {
      return result
    }
    if (!patterns.includes(result.pattern)) {
      patterns.push(result.pattern)
    }
    result.notes.forEach((note) => notes.add(note))
  }

  return { ok: true, patterns, notes: [...notes] }
}

/** True when every origin matched by `sub` is also matched by `grant`. Ports must be the same. */
export function within(sub: SitePattern, grant: SitePattern): boolean {
  if (grant.scheme !== '*' && sub.scheme !== grant.scheme) {
    return false
  }
  if (sub.port !== grant.port) {
    return false
  }
  if (!grant.wildcard) {
    return !sub.wildcard && sub.host === grant.host
  }

  return sub.host === grant.host || sub.host.endsWith(`.${grant.host}`)
}

/** Parses a pattern or an origin such as "https://example.com". Returns undefined when invalid. */
function siteOf(target: string): SitePattern | undefined {
  const parsed = parseSitePattern(target)

  return parsed.ok ? parsed.site : undefined
}

/** True when `target` (pattern or origin) lies entirely inside `grant`. */
export function isWithinPattern(target: string, grant: string): boolean {
  const sub = siteOf(target)
  const parent = siteOf(grant)

  return sub !== undefined && parent !== undefined && within(sub, parent)
}

/**
 * The granted pattern that covers `target`. Exact hosts win over wildcards, so the most specific
 * grant is reported. Returns undefined when nothing covers it.
 */
export function coveringGrant(target: string, grants: string[]): string | undefined {
  const hits = grants.filter((grant) => isWithinPattern(target, grant))

  return hits.sort((a, b) => Number(a.includes('*.')) - Number(b.includes('*.')))[0]
}

/** Granted patterns that are entirely inside `target`, for example subdomains a wildcard would add. */
export function includedGrants(target: string, grants: string[]): string[] {
  return grants.filter((grant) => isWithinPattern(grant, target))
}

/** True when `target` is the same normalized pattern as one of `grants`. */
export function isSamePattern(target: string, grants: string[]): boolean {
  const normalized = parseSitePattern(target)

  if (!normalized.ok) {
    return false
  }

  return grants.some((grant) => {
    const existing = parseSitePattern(grant)

    return existing.ok && existing.pattern === normalized.pattern
  })
}

/** Pausing is stored as a pattern or origin. It applies to every target inside it. */
export function isPausedFor(paused: string[], target: string): boolean {
  return paused.some((entry) => isWithinPattern(target, entry))
}

/**
 * The pattern that replaces an address which has a path, or null when there is nothing to cut. A host permission
 * covers the whole host, so the path is removed where the user can see it, instead of staying in the field.
 */
export function withoutPath(input: string): string | null {
  const result = parseSitePattern(input)

  return result.ok && result.notes.includes(PATH_NOTE) ? result.pattern : null
}
