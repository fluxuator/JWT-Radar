import { createPrefStore } from '@fluxuator/plugwright/lib'

import { CLIPBOARD_TIMEOUT_DEFAULT_MS, CLIPBOARD_TIMEOUT_OPTIONS_MS, ClipboardTimeoutMs } from './clipboard-cleanup'
import { RelatedRange, RelatedRangeMap } from './related'
import { RETENTION_OPTIONS, RetentionMs } from './retention'

export type Theme = 'system' | 'light' | 'dark'

/** User preferences. Stored in chrome.storage.local. Tokens never go here. */
export interface Prefs {
  /** Short message on the page after Quick Copy. Uses no extra permission. Off leaves only the toolbar icon. */
  quickCopyFeedback: boolean
  /** One radar sweep when the first token of a tab is found. */
  animateOnDetection: boolean
  /** Show the number of distinct tokens as a badge when there is more than one. */
  showTokenCount: boolean
  /** Hide expired tokens in the popup. DevTools always lists them. Visibility only: nothing is deleted. */
  hideExpiredTokens: boolean
  theme: Theme
  /** Extra exact origins (APIs, auth hosts) per allowed site. Permissions are granted separately. */
  relatedOrigins: Record<string, string[]>
  /** Port ranges per site, one logical entry each. Chrome still grants every port separately. */
  relatedRanges: RelatedRangeMap
  /** Match patterns or origins where monitoring is paused. Covers every target inside the entry. The permission stays granted. */
  pausedOrigins: string[]
  /** Replace the copied token on the clipboard after a delay. Takes effect only with the clipboardRead permission. */
  autoClearClipboard: boolean
  clipboardTimeoutMs: ClipboardTimeoutMs
  /** How long a token stays listed after it was last seen. `null` means until the browser session ends. */
  tokenRetentionMs: RetentionMs
  /** Set once the popup has shown the auto-clear tip after a first copy. Stored only so the tip appears once. */
  clipboardHintSeen: boolean
}

export const DEFAULT_PREFS: Prefs = {
  quickCopyFeedback: true,
  animateOnDetection: true,
  showTokenCount: true,
  hideExpiredTokens: true,
  theme: 'system',
  relatedOrigins: {},
  relatedRanges: {},
  pausedOrigins: [],
  autoClearClipboard: false,
  clipboardTimeoutMs: CLIPBOARD_TIMEOUT_DEFAULT_MS,
  tokenRetentionMs: null,
  clipboardHintSeen: false,
}

const isTheme = (value: unknown): value is Theme => value === 'system' || value === 'light' || value === 'dark'
const isTimeout = (value: unknown): value is ClipboardTimeoutMs =>
  CLIPBOARD_TIMEOUT_OPTIONS_MS.some((option) => option === value)
const isRetention = (value: unknown): value is RetentionMs =>
  value === null || (typeof value === 'number' && RETENTION_OPTIONS.some((option) => option.ms === value))
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

const isPort = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 65535

/** A stored range is kept only when it is well formed. Anything else is dropped, never guessed at. */
const isRelatedRange = (value: unknown): value is RelatedRange => {
  if (value === null || typeof value !== 'object') {
    return false
  }

  const range = value as Partial<RelatedRange>

  return typeof range.origin === 'string' && isPort(range.start) && isPort(range.end) && range.start <= range.end
}

/**
 * Builds preferences from whatever is stored. Missing or malformed values fall back to the defaults,
 * so older or damaged storage keeps working without a separate migration step.
 */
export function withDefaults(stored: Record<string, unknown>): Prefs {
  const related = stored.relatedOrigins
  const relatedOrigins: Record<string, string[]> = {}

  if (related !== null && typeof related === 'object' && !Array.isArray(related)) {
    for (const [site, hosts] of Object.entries(related)) {
      if (isStringArray(hosts)) {
        relatedOrigins[site] = hosts
      }
    }
  }

  const ranges = stored.relatedRanges
  const relatedRanges: RelatedRangeMap = {}

  if (ranges !== null && typeof ranges === 'object' && !Array.isArray(ranges)) {
    for (const [site, entries] of Object.entries(ranges)) {
      if (Array.isArray(entries)) {
        relatedRanges[site] = entries.filter(isRelatedRange)
      }
    }
  }

  return {
    quickCopyFeedback:
      typeof stored.quickCopyFeedback === 'boolean' ? stored.quickCopyFeedback : DEFAULT_PREFS.quickCopyFeedback,
    animateOnDetection:
      typeof stored.animateOnDetection === 'boolean' ? stored.animateOnDetection : DEFAULT_PREFS.animateOnDetection,
    showTokenCount: typeof stored.showTokenCount === 'boolean' ? stored.showTokenCount : DEFAULT_PREFS.showTokenCount,
    hideExpiredTokens:
      typeof stored.hideExpiredTokens === 'boolean' ? stored.hideExpiredTokens : DEFAULT_PREFS.hideExpiredTokens,
    theme: isTheme(stored.theme) ? stored.theme : DEFAULT_PREFS.theme,
    relatedOrigins,
    relatedRanges,
    pausedOrigins: isStringArray(stored.pausedOrigins) ? stored.pausedOrigins : [],
    autoClearClipboard:
      typeof stored.autoClearClipboard === 'boolean' ? stored.autoClearClipboard : DEFAULT_PREFS.autoClearClipboard,
    clipboardTimeoutMs: isTimeout(stored.clipboardTimeoutMs)
      ? stored.clipboardTimeoutMs
      : DEFAULT_PREFS.clipboardTimeoutMs,
    tokenRetentionMs: isRetention(stored.tokenRetentionMs) ? stored.tokenRetentionMs : DEFAULT_PREFS.tokenRetentionMs,
    clipboardHintSeen:
      typeof stored.clipboardHintSeen === 'boolean' ? stored.clipboardHintSeen : DEFAULT_PREFS.clipboardHintSeen,
  }
}

const store = createPrefStore<Prefs>({
  defaults: DEFAULT_PREFS,
  parse: (stored) => withDefaults(stored),
})

export async function getPrefs(): Promise<Prefs> {
  return store.get()
}

export async function setPrefs(patch: Partial<Prefs>): Promise<void> {
  await store.set(patch)
}
