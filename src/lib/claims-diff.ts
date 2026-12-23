/** Top-level claim differences between two JWT payloads. Used by the DevTools panel to show what changed when a token refreshes. */

import { JsonObject } from './jwt'

export interface ClaimChange {
  key: string
  kind: 'added' | 'removed' | 'changed'
  before?: unknown
  after?: unknown
}

/** Top-level claim differences between two payloads, sorted by claim name. */
export function diffClaims(before: JsonObject, after: JsonObject): ClaimChange[] {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()
  const changes: ClaimChange[] = []

  for (const key of keys) {
    const inBefore = Object.hasOwn(before, key)
    const inAfter = Object.hasOwn(after, key)

    if (inBefore && !inAfter) {
      changes.push({
        key,
        kind: 'removed',
        before: before[key],
      })
    } else if (!inBefore && inAfter) {
      changes.push({
        key,
        kind: 'added',
        after: after[key],
      })
    } else if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changes.push({
        key,
        kind: 'changed',
        before: before[key],
        after: after[key],
      })
    }
  }

  return changes
}
