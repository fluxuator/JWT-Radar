/** Session storage key prefixes of the per-tab state. The background writes them and the popup watches them. */
export const TOKENS_PREFIX = 'tokens:'
export const RELOAD_PREFIX = 'reload:'

/** True when a session storage change touches a tab's tokens or its reload mark, so an open popup must redraw. */
export function touchesTabState(changes: Record<string, unknown>): boolean {
  return Object.keys(changes).some((key) => key.startsWith(TOKENS_PREFIX) || key.startsWith(RELOAD_PREFIX))
}
