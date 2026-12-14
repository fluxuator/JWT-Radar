import { TokenRecord } from './token-store'

/** Retention choices in milliseconds. `null` keeps tokens until the browser session ends. */
export const RETENTION_OPTIONS = [
  { label: '1 minute', ms: 60_000 },
  { label: '5 minutes', ms: 5 * 60_000 },
  { label: '15 minutes', ms: 15 * 60_000 },
  { label: '30 minutes', ms: 30 * 60_000 },
  { label: 'Browser session', ms: null },
] as const

export type RetentionMs = (typeof RETENTION_OPTIONS)[number]['ms']

/**
 * Drops records not seen within the retention window, measured from lastSeen. Used on every read as well as
 * on write, so a stale entry cannot reach the popup or DevTools even when background cleanup was delayed.
 */
export function withinRetention(list: TokenRecord[], nowMs: number, retentionMs: RetentionMs): TokenRecord[] {
  if (retentionMs === null) {
    return list
  }

  return list.filter((record) => nowMs - record.lastSeen <= retentionMs)
}
