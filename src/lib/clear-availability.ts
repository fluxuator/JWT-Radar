import { PENDING_KEY } from './clipboard-cleanup'
import { TOKENS_PREFIX } from './tab-keys'

/** Which manual clear actions have something to clear, read from chrome.storage.session. */
export interface ClearAvailability {
  /** At least one tab has a detected token. */
  tokens: boolean
  /** A copied token is still tracked for cleanup, so the clipboard may still hold it. */
  copied: boolean
}

export function clearAvailability(session: Record<string, unknown>): ClearAvailability {
  const tokens = Object.entries(session).some(([key, value]) => {
    if (!key.startsWith(TOKENS_PREFIX) || value === null || typeof value !== 'object') {
      return false
    }

    const list = (value as { tokens?: unknown }).tokens

    return Array.isArray(list) && list.length > 0
  })

  return { tokens, copied: session[PENDING_KEY] !== undefined && session[PENDING_KEY] !== null }
}

/** True when a session storage change can change what the clear actions have to clear. */
export function touchesClearAvailability(changes: Record<string, unknown>): boolean {
  return Object.keys(changes).some((key) => key === PENDING_KEY || key.startsWith(TOKENS_PREFIX))
}
