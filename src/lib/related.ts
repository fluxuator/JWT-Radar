import { isWithinPattern } from './match-pattern'
import { normalizeRelatedHost, originOf, originPattern } from './origin'
import { parsePortRange, rangePorts } from './port-range'

/**
 * Related hosts as stored and as matched. A single host is an exact origin in `relatedOrigins`. A port range is one
 * logical entry in `relatedRanges`: its scheme and host, plus inclusive ports. Chrome grants each origin on its own
 * (it has no port ranges), so a range is expanded into origins only when permissions are requested or released.
 */

export interface RelatedRange {
  /** Scheme and host without a port, such as "http://localhost". */
  origin: string
  /** Both ends inclusive. */
  start: number
  end: number
}

export type RelatedOriginMap = Record<string, string[]>
export type RelatedRangeMap = Record<string, RelatedRange[]>

/** Every origin a range stands for, in port order. */
export function rangeOrigins(range: RelatedRange): string[] {
  return rangePorts(range)
    .map((port) => originOf(`${range.origin}:${port}`))
    .filter((origin): origin is string => origin !== null)
}

/** Unique origins of one site: its single hosts plus every port of its ranges. Overlaps count once. */
export function siteRelatedOrigins(site: string, origins: RelatedOriginMap, ranges: RelatedRangeMap = {}): string[] {
  const unique = new Set<string>(origins[site] ?? [])

  for (const range of ranges[site] ?? []) {
    rangeOrigins(range).forEach((origin) => unique.add(origin))
  }

  return [...unique]
}

/** The effective related origins of every site, for comparing before and after a change. */
export function effectiveRelatedBySite(
  origins: RelatedOriginMap,
  ranges: RelatedRangeMap = {}
): Record<string, string[]> {
  const sites = new Set([...Object.keys(origins), ...Object.keys(ranges)])
  const result: Record<string, string[]> = {}

  for (const site of sites) {
    result[site] = siteRelatedOrigins(site, origins, ranges)
  }

  return result
}

/** Every related origin of every site, unique. */
export function allRelatedOrigins(origins: RelatedOriginMap, ranges: RelatedRangeMap = {}): Set<string> {
  return new Set(Object.values(effectiveRelatedBySite(origins, ranges)).flat())
}

/**
 * The origins that may lose their Chrome permission after `removed` is taken out of the related lists. An origin
 * stays when another related entry (of any site) still lists it, or when a website the user added covers it.
 * `after` holds the related lists once the removal is saved; `before` is the state before it, used to tell the
 * related grants from the websites.
 */
export function releasableOrigins(
  removed: string[],
  before: { origins: RelatedOriginMap; ranges: RelatedRangeMap },
  after: { origins: RelatedOriginMap; ranges: RelatedRangeMap },
  grants: string[]
): string[] {
  const stillUsed = allRelatedOrigins(after.origins, after.ranges)
  const relatedPatterns = new Set(
    [...allRelatedOrigins(before.origins, before.ranges)].map((origin) => originPattern(origin))
  )
  const websites = grants.filter((grant) => !relatedPatterns.has(grant))

  return removed.filter((origin) => !stillUsed.has(origin) && !websites.some((site) => isWithinPattern(origin, site)))
}

/** A Related hosts entry that is a port range, in its stored form, or null when it is not a range. */
export function rangeEntry(input: string): RelatedRange | null {
  const parsed = parsePortRange(input)

  if (parsed.kind !== 'range') {
    return null
  }

  const origin = normalizeRelatedHost(parsed.range.host)

  return origin === null
    ? null
    : {
        origin,
        start: parsed.range.start,
        end: parsed.range.end,
      }
}
