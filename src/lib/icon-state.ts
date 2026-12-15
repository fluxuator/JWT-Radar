import { IconTheme } from './appearance'

export type IconPaths = Record<16 | 24 | 32, string>

/** Paths for one asset name in one icon set, e.g. icons/dark/active-16.png. */
const statePaths = (theme: IconTheme, name: string): IconPaths => ({
  16: `icons/${theme}/${name}-16.png`,
  24: `icons/${theme}/${name}-24.png`,
  32: `icons/${theme}/${name}-32.png`,
})

/** 'idle': monitored and already reading the page, no token yet. It uses the grey inactive icon. */
export type IconState = 'inactive' | 'idle' | 'paused' | 'waiting' | 'active' | 'expired' | 'copied'

export interface TabIconInput {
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

/** Static toolbar icon for a state in the given icon set. */
export function staticIconPaths(state: IconState, theme: IconTheme): IconPaths {
  return statePaths(theme, state === 'idle' ? 'inactive' : state)
}

/**
 * No authorization is inactive, a paused site is paused, and copy feedback beats what is left. Otherwise: no token is waiting,
 * all distinct tokens expired is expired, and anything else is active.
 */
export function deriveIconState(input: TabIconInput): IconState {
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
      return 'JWT Radar - Site access required'
    case 'idle':
      return 'JWT Radar - Monitoring, no tokens yet'
    case 'paused':
      return 'JWT Radar - Monitoring paused'
    case 'waiting':
      return 'JWT Radar - Reload the page to find tokens'
    case 'copied':
      return 'JWT Radar - JWT copied to clipboard'
    case 'expired':
      return 'JWT Radar - Token expired'
    case 'active':
      return tokenCount > 1 ? `JWT Radar - ${tokenCount} tokens detected` : 'JWT Radar - Click to copy JWT'
  }
}

/** The distinct token count, shown from one token up. No tokens, no badge. Chrome shortens a long badge itself. */
export function badgeFor(tokenCount: number): string {
  return tokenCount > 0 ? String(tokenCount) : ''
}

/** Badge text of the waiting state: a reload mark, so the next step is visible without opening the popup. */
export const RELOAD_HINT_BADGE = '\u21bb'

/** The failure mark beats the reload hint, which beats the token count (shown only if the user wants it). */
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

/** Share of the clipboard cleanup still left, 0 to 1. Null when there is no timed cleanup or it is over. */
export function cleanupIconShare(
  pending: { deadlineMs: number } | undefined,
  totalMs: number,
  nowMs: number
): number | null {
  if (!pending || totalMs <= 0) {
    return null
  }

  const remaining = pending.deadlineMs - nowMs

  return remaining > 0 ? Math.min(1, remaining / totalMs) : null
}

/** Shares at which the toolbar ring is redrawn. Alarms, not timers: a timer would keep the worker awake. */
export const COUNTDOWN_STEPS = [0.75, 0.5, 0.25] as const

/** Seconds before the deadline where the countdown changes colour band (see countdownTone). */
export const TONE_BOUNDARY_MS = [10_000, 5_000] as const

/** Absolute times of the redraws that still lie ahead: the share steps and the colour boundaries. */
export function cleanupStepTimes(deadlineMs: number, totalMs: number, nowMs: number): number[] {
  const shareTimes = COUNTDOWN_STEPS.map((share) => deadlineMs - share * totalMs)
  const toneTimes = TONE_BOUNDARY_MS.map((ms) => deadlineMs - ms)

  return [...shareTimes, ...toneTimes].filter((time) => time > nowMs).sort((a, b) => a - b)
}
