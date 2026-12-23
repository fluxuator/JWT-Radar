/** Toolbar icon state computation: unsupported, inactive, paused, waiting, idle, expired, active, copied. Reads a tab's tokens and prefs; writes an icon state string. */

import { ToolbarIconState } from './toolbar-icon'

/** 'idle': scanning and already reading the page, no token yet. It draws the same radar as 'waiting'. */
export type IconState = ToolbarIconState

export interface TabIconInput {
  /** The tab shows a page that is not http or https, so JWT Radar can never read it. */
  unsupported?: boolean
  authorized: boolean
  /** Allowed site the user paused: shown apart from a site with no access. */
  paused?: boolean
  tokens: { expired: boolean }[]
  copiedActive: boolean
  /** The page was open before it was allowed and has not been reloaded since. Missing means true. */
  needsReload?: boolean
}

/** How long the toolbar shows the green copied icon. */
export const COPY_FEEDBACK_MS = 2000
export const SCAN_FRAME_COUNT = 24
export const SCAN_FRAME_MS = 40

/**
 * A page that cannot be read is unsupported, no authorization is inactive, a paused site is paused, and copy
 * feedback beats what is left. Otherwise: no token is waiting, all distinct tokens expired is expired, and anything
 * else is active.
 */
export function deriveIconState(input: TabIconInput): IconState {
  if (input.unsupported) {
    return 'unsupported'
  }
  if (!input.authorized) {
    return 'inactive'
  }
  if (input.paused) {
    return 'paused'
  }
  if (input.copiedActive) {
    return 'copied'
  }
  if (input.tokens.length === 0) {
    return input.needsReload === false ? 'idle' : 'waiting'
  }

  return input.tokens.every((token) => token.expired) ? 'expired' : 'active'
}

export function tooltipFor(state: IconState, tokenCount: number): string {
  switch (state) {
    case 'inactive':
      return 'JWT Radar - Website not allowed'
    case 'unsupported':
      return 'JWT Radar - Unsupported page'
    case 'idle':
      return 'JWT Radar - Scanning on, waiting for JWT tokens'
    case 'paused':
      return 'JWT Radar - Scanning off'
    case 'waiting':
      return 'JWT Radar - Reload the page to find tokens'
    case 'copied':
      return 'JWT Radar - JWT copied to clipboard'
    case 'expired':
      return 'JWT Radar - Token expired'
    case 'active':
      return tokenCount > 1 ? `JWT Radar - ${tokenCount} tokens detected` : 'JWT Radar - Click to copy token'
  }
}

/** The distinct token count, shown from one token up. No tokens, no badge. Chrome shortens a long badge itself. */
export function badgeFor(tokenCount: number): string {
  return tokenCount > 0 ? String(tokenCount) : ''
}

/** Badge text of the waiting state: a reload mark, so the next step is visible without opening the popup. */
export const RELOAD_HINT_BADGE = '\u21bb'

/** The failure mark beats the reload hint, which beats the token count (shown only if the user wants it). */
// eslint-disable-next-line fluxuator/expand-objects -- Prettier collapses it again; fixed after eslint-config-fluxuator 5.2.0
export function badgeTextFor(input: { state: IconState; count: number; showCount: boolean; failed: boolean }): string {
  if (input.failed) {
    return '!'
  }
  if (input.state === 'waiting') {
    return RELOAD_HINT_BADGE
  }

  return input.showCount ? badgeFor(input.count) : ''
}

/**
 * What the Quick Copy shortcut does for the active tab. Only `copy` copies. Several tokens are never picked for
 * the user: the popup opens so they choose.
 */
export type QuickCopyAction = 'permission' | 'status' | 'select' | 'copy'

export function quickCopyAction(input: { authorized: boolean; count: number }): QuickCopyAction {
  if (!input.authorized) {
    return 'permission'
  }
  if (input.count === 0) {
    return 'status'
  }

  return input.count === 1 ? 'copy' : 'select'
}
