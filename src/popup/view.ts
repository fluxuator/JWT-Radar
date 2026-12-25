import { applyTheme } from '@fluxuator/plugwright/lib'
import { Temporal } from 'temporal-polyfill'

import {
  CLEANUP_RESULT_KEY,
  CleanupResult,
  isTimed,
  PENDING_KEY,
  PendingCleanup,
  TimedCleanup,
} from '../lib/clipboard-cleanup'
import { TabTokensResponse, TokenListItem } from '../lib/messages'
import { originOf } from '../lib/origin'
import { getPrefs } from '../lib/prefs'
import { presentToken } from '../lib/token-presentation'
import { describeExpiry, ExpiryView } from '../lib/token-view'
import { RadarToken } from '../ui/token-radar'

import { expiresAtMs, isExpiredAt } from './expired'

/** 'reload': allowed and not paused, no token, and the page was open before it was allowed, so it needs a reload. */
export type Status = 'on' | 'off' | 'paused' | 'reload'

/**
 * What the popup shows below the header. Decided once per load, from the background's answer. A paused site has no mode
 * of its own: it shows 'tokens' or 'idle' like a monitored one, and `status` says that it is paused.
 */
export type Mode = 'unsupported' | 'permission' | 'waiting' | 'idle' | 'tokens'

export interface TokenRowModel {
  item: TokenListItem
  fingerprint: string
  /** The storage key name when there is one, otherwise a short fingerprint. */
  title: string
  /** Fingerprint and sources, or only the sources when the title is a key name. */
  secondary: string
  /** The key or cookie name the token was found under. Undefined when it has none, for example in a header. */
  keyName: string | undefined
  /** The short fingerprint: the first 8 hex characters of the SHA-256 hash of the whole token. */
  short: string
  expiry: ExpiryView
  /** The exp claim in epoch milliseconds, when the token has one. */
  expiresAtMs: number | undefined
}

export interface PopupView {
  mode: Mode
  tabId: number | undefined
  /** Host shown in the header, without scheme. Null on pages JWT Radar cannot read. */
  hostname: string | null
  status: Status | null
  origin: string | null
  rows: TokenRowModel[]
  pending: TimedCleanup | undefined
  clipboardTimeoutMs: number
  nowMs: number
  /** The last cleanup that really cleared the clipboard, for its short confirmation. Never holds a token. */
  cleanupResult: CleanupResult | undefined
  /** The user cleared the tokens of this tab and none came back yet. */
  cleared: boolean
  /** Preference: expired tokens are hidden in the popup until the user shows them. */
  hideExpiredTokens: boolean
}

/** Loads everything the popup shows from the active tab, the background and storage. */
export async function loadPopupView(): Promise<PopupView> {
  const prefs = await getPrefs()
  const nowMs = Temporal.Now.instant().epochMilliseconds

  // Apply the theme before any early return, so the empty state also follows the preference.
  applyTheme(prefs.theme)

  // Chrome types the first tab as defined, but the query can match no tab at all.
  const [tab] = (await chrome.tabs.query({ active: true, currentWindow: true })) as (chrome.tabs.Tab | undefined)[]
  const origin = originOf(tab?.url)

  if (!tab?.id || !origin) {
    return unsupported(nowMs, prefs.clipboardTimeoutMs)
  }

  const [data, cleanupResult] = await Promise.all([
    chrome.runtime.sendMessage<{ type: 'list-tokens'; tabId: number }, TabTokensResponse>({
      type: 'list-tokens',
      tabId: tab.id,
    }),
    lastCleanupResult(),
  ])
  const base = {
    cleanupResult,
    tabId: tab.id,
    hostname: origin.replace(/^https?:\/\//, ''),
    origin,
    status: statusOf(data),
    nowMs,
    clipboardTimeoutMs: prefs.clipboardTimeoutMs,
    cleared: data.cleared,
    hideExpiredTokens: prefs.hideExpiredTokens,
  }

  if (!data.authorized) {
    return {
      ...base,
      mode: 'permission',
      rows: [],
      pending: undefined,
    }
  }
  if (data.tokens.length === 0) {
    // A paused site is not read, so it never asks for a reload.
    return {
      ...base,
      mode: data.needsReload && !data.paused ? 'waiting' : 'idle',
      rows: [],
      pending: undefined,
    }
  }

  // The live pending copy and the token rows do not depend on each other.
  const [pending, rows] = await Promise.all([
    livePending(nowMs),
    Promise.all(data.tokens.map((item) => tokenRow(item, nowMs))),
  ])

  return {
    ...base,
    mode: 'tokens',
    rows,
    pending,
  }
}

function unsupported(nowMs: number, clipboardTimeoutMs: number): PopupView {
  return {
    mode: 'unsupported',
    tabId: undefined,
    hostname: null,
    cleared: false,
    cleanupResult: undefined,
    status: null,
    origin: null,
    rows: [],
    pending: undefined,
    clipboardTimeoutMs,
    nowMs,
    hideExpiredTokens: false,
  }
}

/**
 * The radar's view of the rows: one entry per token, with the stable fingerprint and the last detection time. A token
 * whose exp has passed is inactive: the radar draws it grey.
 */
export function radarTokens(rows: TokenRowModel[], nowMs: number): RadarToken[] {
  return rows.map((row) => ({
    id: row.fingerprint,
    lastSeen: row.item.lastSeen,
    inactive: isExpiredAt(row.item.token, nowMs),
  }))
}

/** Status shown in the popup header. Exported so the rule can be tested without Chrome. */
export function statusOf(data: TabTokensResponse): Status {
  if (!data.authorized) {
    return 'off'
  }

  if (data.paused) {
    return 'paused'
  }

  // Only a page that was open before it was allowed asks for a reload. A page read from the start just has no token.
  return data.tokens.length === 0 && data.needsReload ? 'reload' : 'on'
}

/** Live pending cleanup, if it still has time left. Read from session storage, so a reopened popup shows it too. */
async function livePending(nowMs: number): Promise<TimedCleanup | undefined> {
  const stored = await chrome.storage.session.get(PENDING_KEY)
  const pending = stored[PENDING_KEY] as PendingCleanup | undefined

  return isTimed(pending) && pending.deadlineMs > nowMs ? pending : undefined
}

/** The stored result of the last real clipboard cleanup, if any. It is written only after the write succeeded. */
async function lastCleanupResult(): Promise<CleanupResult | undefined> {
  const stored = await chrome.storage.session.get(CLEANUP_RESULT_KEY)

  return stored[CLEANUP_RESULT_KEY] as CleanupResult | undefined
}

async function tokenRow(item: TokenListItem, nowMs: number): Promise<TokenRowModel> {
  const { fingerprint, title, secondary, short, keyName } = await presentToken(item)

  return {
    item,
    fingerprint,
    title,
    secondary,
    keyName,
    short,
    expiry: describeExpiry(item.token, nowMs),
    expiresAtMs: expiresAtMs(item.token),
  }
}

/**
 * The fingerprints of the cards whose name is shared with another visible card. A card with a name nobody else shows
 * needs no suffix. The short fingerprint is only a display aid, so the full fingerprint stays the card's identity.
 */
export function ambiguousFingerprints(rows: TokenRowModel[]): Set<string> {
  const counts = new Map<string, number>()

  for (const row of rows) {
    if (row.keyName !== undefined) {
      counts.set(row.keyName, (counts.get(row.keyName) ?? 0) + 1)
    }
  }

  return new Set(
    rows.filter((row) => row.keyName !== undefined && (counts.get(row.keyName) ?? 0) > 1).map((row) => row.fingerprint)
  )
}
