import { coveringGrant, includedGrants, isSamePattern } from '../lib/match-pattern'
import { parsePortRange } from '../lib/port-range'
import { parseSitePattern, parseSitePatterns } from '../lib/site-pattern'

/**
 * The patterns the Add field would request: every port of a range, minus the ones already allowed or covered by a
 * grant. Empty when the input is invalid or everything is already allowed.
 */
export function freshPatterns(value: string, grants: string[]): string[] {
  const result = parseSitePatterns(value)

  if (!result.ok) {
    return []
  }

  return result.patterns.filter(
    (pattern) => !isSamePattern(pattern, grants) && coveringGrant(pattern, grants) === undefined
  )
}

/**
 * One line for the preview. A port range is described by its host and ends, not by a list of every port: a range of
 * fifty ports would otherwise fill the card. Single sites keep the full pattern.
 */
function requestSummary(value: string, fresh: string[]): string {
  const parsed = parsePortRange(value)

  if (parsed.kind === 'range' && fresh.length > 1) {
    const first = parseSitePattern(`${parsed.range.host}:${parsed.range.start}`)

    if (first.ok) {
      const { scheme, host, wildcard } = first.site

      return `Will request ${scheme}://${wildcard ? '*.' : ''}${host} ports ${parsed.range.start} to ${parsed.range.end} (${fresh.length} ports).`
    }
  }

  return `Will request: ${fresh.join(', ')}`
}

/** Pure validation of the add form. Returns the message, whether the patterns can be requested, and the preview. */
export function evaluatePattern(
  value: string,
  grants: string[]
): {
  message: string
  valid: boolean
  preview: string
} {
  if (value.trim() === '') {
    return {
      message: '',
      valid: false,
      preview: '',
    }
  }

  const result = parseSitePatterns(value)

  if (!result.ok) {
    return {
      message: result.error,
      valid: false,
      preview: '',
    }
  }

  const fresh = freshPatterns(value, grants)

  if (fresh.length === 0) {
    const [first] = result.patterns
    const message =
      result.patterns.length === 1
        ? isSamePattern(first, grants)
          ? `${first} is already allowed.`
          : `Already allowed through ${coveringGrant(first, grants)}.`
        : 'Every port in this range is already allowed.'

    return {
      message,
      valid: false,
      preview: '',
    }
  }

  const skipped = result.patterns.length - fresh.length
  const inside = fresh.flatMap((pattern) => includedGrants(pattern, grants))
  const preview = [
    requestSummary(value, fresh),
    ...(skipped > 0 ? [`${skipped} already allowed, not requested again.`] : []),
    ...result.notes,
    ...(inside.length > 0 ? [`Already includes: ${inside.join(', ')}`] : []),
  ].join(' ')

  return {
    message: '',
    valid: true,
    preview,
  }
}
