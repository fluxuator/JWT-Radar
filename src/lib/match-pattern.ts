/**
 * Containment between Chrome host permission patterns: whether one pattern lies inside another, and which grant covers
 * a target. Parsing lives in site-pattern.ts.
 */

import { parseSitePattern, SitePattern } from './site-pattern'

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
