import { Temporal } from 'temporal-polyfill'

import { FALLBACK_ICON_THEME, IconTheme, iconThemeFor, SYSTEM_DARK_KEY } from '../lib/appearance'
import { recordDiagnostic } from '../lib/diagnostic-errors'
import { badgeTextFor, COPY_FEEDBACK_MS, deriveIconState, staticIconPaths, tooltipFor } from '../lib/icon-state'
import { isPausedFor } from '../lib/match-pattern'
import { originOf } from '../lib/origin'
import { getPrefs, Theme } from '../lib/prefs'
import { withinRetention } from '../lib/retention'
import { ScanScheduler } from '../lib/scan-scheduler'
import { isTokenExpired, nextExpiryAtMs, visibleTokens } from '../lib/visible-tokens'

import { isAuthorized } from './access'
import { copyTextToTab } from './copy'
import { scanFrameData } from './scan-frames'
import { getTab, needsReload } from './session'

const FAILURE_FEEDBACK_MS = 3000

const FAILURE_COLOR: [number, number, number, number] = [185, 28, 28, 255]
/** Graphite badge with white text, matching the palette. Red is reserved for the failure state. */
const BADGE_COLOR: [number, number, number, number] = [51, 65, 85, 255]
const BADGE_TEXT_COLOR: [number, number, number, number] = [255, 255, 255, 255]

/** Size of the copied icon, drawn in code so no extra image assets ship with the extension. */
const COPIED_ICON_SIZES = [16, 24, 32] as const
const COPIED_ICON_GREEN = '#15803d'

const copyActive = new Set<number>()
const copyTimers = new Map<number, ReturnType<typeof setTimeout>>()
const failures = new Set<number>()
const failureTimers = new Map<number, ReturnType<typeof setTimeout>>()

export const isCopyActive = (tabId: number): boolean => copyActive.has(tabId)

/** Icon set in use. Updated on every render, so the scan animation matches the current theme. */
let iconTheme: IconTheme = FALLBACK_ICON_THEME

/** Reads the appearance preference and the OS theme mirrored by the extension pages. */
export async function resolveIconTheme(theme: Theme): Promise<IconTheme> {
  const stored = await chrome.storage.local.get(SYSTEM_DARK_KEY)
  const systemDark = typeof stored[SYSTEM_DARK_KEY] === 'boolean' ? stored[SYSTEM_DARK_KEY] : undefined

  return iconThemeFor(theme, systemDark)
}

export const scanner = new ScanScheduler({
  render: (tabId, frame) => {
    try {
      chrome.action
        .setIcon({ tabId, imageData: scanFrameData(frame) })
        .catch(() => recordDiagnostic('toolbar-icon', 'ICON_UPDATE_FAILED'))
    } catch {
      // Drawing failed (no OffscreenCanvas or 2d context). Stop the sweep, or the tab would stay marked as scanning
      // and its icon would never update again.
      recordDiagnostic('toolbar-icon', 'ICON_UPDATE_FAILED')
      scanner.cancel(tabId)
      void renderTab(tabId)
    }
  },
  done: (tabId) => {
    void renderTab(tabId)
  },
  schedule: (callback, ms) => setTimeout(callback, ms),
  cancelSchedule: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
})

let copiedIcon: Promise<Record<(typeof COPIED_ICON_SIZES)[number], ImageData>> | undefined

/**
 * Green square with a white checkmark, drawn once per service worker. Contrast of white on the green is about 5:1,
 * and the mark is drawn at the size of each toolbar icon so it stays sharp.
 */
function copiedIconData(): Promise<Record<(typeof COPIED_ICON_SIZES)[number], ImageData>> {
  copiedIcon ??= Promise.resolve().then(() => {
    const drawn = {} as Record<(typeof COPIED_ICON_SIZES)[number], ImageData>

    for (const size of COPIED_ICON_SIZES) {
      const canvas = new OffscreenCanvas(size, size)
      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('2d context unavailable')
      }

      const scale = size / 32

      context.fillStyle = COPIED_ICON_GREEN
      context.beginPath()
      context.roundRect(0, 0, size, size, 6 * scale)
      context.fill()
      context.strokeStyle = '#ffffff'
      context.lineWidth = 4.5 * scale
      context.lineCap = 'round'
      context.lineJoin = 'round'
      context.beginPath()
      context.moveTo(8 * scale, 17 * scale)
      context.lineTo(14 * scale, 23 * scale)
      context.lineTo(24 * scale, 11 * scale)
      context.stroke()
      drawn[size] = context.getImageData(0, 0, size, size)
    }

    return drawn
  })

  return copiedIcon
}

/** Alarm that redraws a tab when its next token expires, so the toolbar count follows the clock. */
export const EXPIRY_ALARM_PREFIX = 'jwt-radar-expiry:'

/** Tab id of an expiry alarm name, or undefined for any other alarm. */
export function expiryAlarmTab(name: string): number | undefined {
  const id = name.startsWith(EXPIRY_ALARM_PREFIX) ? Number(name.slice(EXPIRY_ALARM_PREFIX.length)) : Number.NaN

  return Number.isInteger(id) ? id : undefined
}

/** Redraws the tab of an expiry alarm. Other alarms are ignored. */
export async function handleExpiryAlarm(name: string): Promise<void> {
  const tabId = expiryAlarmTab(name)

  if (tabId !== undefined) {
    await renderTab(tabId)
  }
}

/** Recomputes icon, tooltip, badge and popup for one tab from its current state. */
export async function renderTab(tabId: number): Promise<void> {
  let tab: chrome.tabs.Tab

  try {
    tab = await chrome.tabs.get(tabId)
  } catch {
    return
  }

  const origin = originOf(tab.url)
  const prefs = await getPrefs()
  const allowed = origin !== null && (await isAuthorized(origin))
  const paused = origin !== null && isPausedFor(prefs.pausedOrigins, origin)
  // Paused sites count as not monitored: no state, no tokens shown, no copy.
  const monitored = allowed && !paused
  const nowMs = Temporal.Now.instant().epochMilliseconds
  const state = await getTab(tabId)
  const tokens =
    monitored && state?.origin === origin ? withinRetention(state.tokens, nowMs, prefs.tokenRetentionMs) : []
  // Every token still decides the icon, but the count shows only what the popup list shows.
  const views = tokens.map((record) => ({ expired: isTokenExpired(record.token, nowMs) }))
  const count = visibleTokens(tokens, nowMs, prefs.hideExpiredTokens).length
  const nextExpiry = prefs.hideExpiredTokens ? nextExpiryAtMs(tokens, nowMs) : undefined
  const failed = failures.has(tabId)
  const iconState = deriveIconState({
    authorized: allowed,
    paused,
    tokens: views,
    copiedActive: copyActive.has(tabId),
    needsReload: await needsReload(tabId),
  })

  iconTheme = await resolveIconTheme(prefs.theme)

  // The count changes when a token expires, so the tab is drawn again then. An alarm survives a sleeping worker.
  const expiryAlarm = `${EXPIRY_ALARM_PREFIX}${tabId}`

  if (nextExpiry === undefined) {
    await chrome.alarms.clear(expiryAlarm)
  } else {
    await chrome.alarms.create(expiryAlarm, { when: nextExpiry + 1000 })
  }

  if (!scanner.isRunning(tabId)) {
    // Copied is a colour state that has no PNG set: it is drawn. Every other state uses the theme's files. The
    // clipboard countdown is shown in the popup only, never on the toolbar icon.
    if (iconState === 'copied') {
      await chrome.action.setIcon({ tabId, imageData: await copiedIconData() })
    } else {
      await chrome.action.setIcon({ tabId, path: staticIconPaths(iconState, iconTheme) })
    }
  }
  await chrome.action.setTitle({
    tabId,
    title: failed ? 'JWT Radar - Copy failed' : paused ? 'JWT Radar - Monitoring paused' : tooltipFor(iconState, count),
  })
  await chrome.action.setBadgeText({
    tabId,
    text: badgeTextFor({ state: iconState, count, showCount: prefs.showTokenCount, failed }),
  })
  await chrome.action.setBadgeBackgroundColor({ tabId, color: failed ? FAILURE_COLOR : BADGE_COLOR })
  await chrome.action.setBadgeTextColor({ tabId, color: BADGE_TEXT_COLOR })
}

function scheduleFlash(
  timers: Map<number, ReturnType<typeof setTimeout>>,
  tabId: number,
  ms: number,
  end: () => void
): void {
  clearTimeout(timers.get(tabId))
  timers.set(
    tabId,
    setTimeout(() => {
      timers.delete(tabId)
      end()
      void renderTab(tabId)
    }, ms)
  )
}

/** Copies the raw token of a tab and shows feedback. Success is reported only if the write succeeded. */
export async function copyWithFeedback(tabId: number, token: string): Promise<boolean> {
  scanner.cancel(tabId)

  const copied = await copyTextToTab(tabId, token)

  if (copied) {
    copyActive.add(tabId)
    scheduleFlash(copyTimers, tabId, COPY_FEEDBACK_MS, () => copyActive.delete(tabId))
  } else {
    failures.add(tabId)
    scheduleFlash(failureTimers, tabId, FAILURE_FEEDBACK_MS, () => failures.delete(tabId))
  }
  await renderTab(tabId)

  return copied
}

/** Stops scans and feedback timers for a tab that navigated or closed. */
export function clearTabRuntime(tabId: number): void {
  scanner.cancel(tabId)
  clearTimeout(copyTimers.get(tabId))
  copyTimers.delete(tabId)
  copyActive.delete(tabId)
  clearTimeout(failureTimers.get(tabId))
  failureTimers.delete(tabId)
  failures.delete(tabId)
  void chrome.alarms.clear(`${EXPIRY_ALARM_PREFIX}${tabId}`)
}
