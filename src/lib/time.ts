import { Temporal } from 'temporal-polyfill'

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/**
 * Human span for expiry and claim times: seconds, minutes, hours (with minutes), days, months, years.
 * Months and years are approximate; the wording is only for reading, never for a decision.
 */
function spanText(ms: number, compact = false): string {
  const seconds = Math.max(1, Math.round(ms / 1000))

  if (seconds < 60) {
    return `${seconds} s`
  }

  const minutes = Math.round(ms / 60_000)

  if (minutes < 60) {
    return `${minutes} min`
  }
  if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60

    return rest === 0 || compact ? `${hours} h` : `${hours} h ${rest} min`
  }

  const days = Math.floor(minutes / (24 * 60))

  if (days < 60) {
    return plural(days, 'day', 'days')
  }
  if (days < 365) {
    return plural(Math.round(days / 30.44), 'month', 'months')
  }

  return plural(Math.floor(days / 365.25), 'year', 'years')
}

/** One-unit span for tight places: "4 days", "2 h", "5 min", "42 s". Hours drop the minutes. */
export function formatCompactSpan(ms: number): string {
  return spanText(ms, true)
}

/** "in 42 min" for the future, "3 min ago" for the past. */
export function formatRelative(target: Temporal.Instant, now: Temporal.Instant): string {
  const diffMs = target.epochMilliseconds - now.epochMilliseconds

  return diffMs >= 0 ? `in ${spanText(diffMs)}` : `${spanText(-diffMs)} ago`
}

/** Human-readable local time, "2026-12-13 15:04", in the given time zone. */
export function formatAbsolute(instant: Temporal.Instant, timeZone: string): string {
  return instant.toZonedDateTimeISO(timeZone).toPlainDateTime().toString({ smallestUnit: 'minute' }).replace('T', ' ')
}

/** Exact local time with seconds and the time zone, "2026-12-13 15:04:05 (Europe/Berlin, UTC+01:00)". For tooltips. */
export function formatExact(instant: Temporal.Instant, timeZone: string): string {
  const zoned = instant.toZonedDateTimeISO(timeZone)
  const local = zoned.toPlainDateTime().toString({ smallestUnit: 'second' }).replace('T', ' ')

  return `${local} (${timeZone}, UTC${zoned.offset})`
}
