import { originPattern } from './origin'

const RELATED_HASH_PREFIX = '#related='

/**
 * Hash that opens Settings on one site's Related hosts panel. The popup links here from the Waiting state. The value is
 * the site's host pattern, the same key Settings stores related hosts under, so the match is exact.
 */
export function relatedHashFor(origin: string): string {
  return `${RELATED_HASH_PREFIX}${encodeURIComponent(originPattern(origin))}`
}

/** The site pattern named by a related-hosts hash, or null for any other hash or a malformed one. */
export function sitePatternFromHash(hash: string): string | null {
  if (!hash.startsWith(RELATED_HASH_PREFIX)) {
    return null
  }

  try {
    const pattern = decodeURIComponent(hash.slice(RELATED_HASH_PREFIX.length))

    return pattern === '' ? null : pattern
  } catch {
    return null
  }
}
