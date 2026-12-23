/** Per-tab token storage: add, deduplicate, sort, cap. Owns no browser APIs — every consumer calls this with a list. */

export type TokenSource = 'header' | 'local-storage' | 'session-storage' | 'cookie'

/** How many storage key names are kept per token. Enough to name it, never a list of everything on the page. */
export const MAX_NAMES_PER_TOKEN = 3

export interface TokenRecord {
  token: string
  sources: TokenSource[]
  /** Storage key or cookie name the token was found under, when the source has names. Never the token itself. */
  names?: string[]
  firstSeen: number
  lastSeen: number
}

export const MAX_TOKENS_PER_TAB = 20

/** Adds a token or refreshes an identical one. Identical tokens are merged regardless of source. */
export function addToken(
  list: TokenRecord[],
  token: string,
  source: TokenSource,
  nowMs: number,
  name?: string
): TokenRecord[] {
  const existing = list.find((record) => record.token === token)
  const names = name === undefined ? [] : [name]

  if (!existing) {
    return capTokens([
      ...list,
      {
        token,
        sources: [source],
        names,
        firstSeen: nowMs,
        lastSeen: nowMs,
      },
    ])
  }

  return list.map((record) =>
    record === existing
      ? {
          ...record,
          sources: record.sources.includes(source) ? record.sources : [...record.sources, source],
          names: mergeNames(record.names ?? [], names),
          lastSeen: nowMs,
        }
      : record
  )
}

function mergeNames(known: string[], incoming: string[]): string[] {
  const seen = new Set(known)
  const result = [...known]

  for (const name of incoming) {
    if (!seen.has(name) && seen.size < MAX_NAMES_PER_TOKEN) {
      seen.add(name)
      result.push(name)
    }
  }

  return result
}

/** Keeps the newest MAX_TOKENS_PER_TAB tokens by firstSeen, in their original order. */
function capTokens(list: TokenRecord[]): TokenRecord[] {
  if (list.length <= MAX_TOKENS_PER_TAB) {
    return list
  }

  const oldestFirst = [...list].sort((a, b) => a.firstSeen - b.firstSeen)
  const dropped = new Set(oldestFirst.slice(0, list.length - MAX_TOKENS_PER_TAB))

  return list.filter((record) => !dropped.has(record))
}

/** Within this window a repeated sighting of the same token and source is not written again. */
export const DUPLICATE_WINDOW_MS = 5000

/**
 * True when the token was already recorded from this source a moment ago. Retention is measured in minutes, so
 * refreshing lastSeen more often than this window changes nothing the user can see.
 */
export function isRecentDuplicate(list: TokenRecord[], token: string, source: TokenSource, nowMs: number): boolean {
  const existing = list.find((record) => record.token === token)

  return existing !== undefined && existing.sources.includes(source) && nowMs - existing.lastSeen < DUPLICATE_WINDOW_MS
}

/** The token most recently seen. Used for quick copy when there is one candidate. */
export function latestToken(list: TokenRecord[]): TokenRecord | undefined {
  return list.reduce<TokenRecord | undefined>(
    (best, record) => (!best || record.lastSeen > best.lastSeen ? record : best),
    undefined
  )
}

/** Latest first, for lists and the DevTools sidebar. */
export function sortForDisplay(list: TokenRecord[]): TokenRecord[] {
  return [...list].sort((a, b) => b.firstSeen - a.firstSeen)
}
