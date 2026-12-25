import { accessPattern } from '../lib/origin'

/**
 * Site access. Chrome's permission list is the source of truth: the cache below only saves repeated
 * `permissions.contains` calls and is cleared whenever the list changes.
 */

export async function isAuthorized(origin: string): Promise<boolean> {
  return chrome.permissions.contains({ origins: [accessPattern(origin)] })
}

export async function grantedPatterns(): Promise<string[]> {
  const { origins = [] } = await chrome.permissions.getAll()

  return origins
}

/** Per-origin answer from chrome.permissions.contains. */
const allowedCache = new Map<string, boolean>()

/** Overlapping grants count: a wildcard grant allows every subdomain it covers. */
export async function isAllowedOrigin(origin: string): Promise<boolean> {
  const cached = allowedCache.get(origin)

  if (cached !== undefined) {
    return cached
  }

  const value = await isAuthorized(origin)

  allowedCache.set(origin, value)

  return value
}

export function clearAllowedCache(): void {
  allowedCache.clear()
}
