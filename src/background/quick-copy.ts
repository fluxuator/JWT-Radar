import { Temporal } from 'temporal-polyfill'

import { quickCopyAction } from '../lib/icon-state'
import { isPausedFor } from '../lib/match-pattern'
import { originOf } from '../lib/origin'
import { getPrefs } from '../lib/prefs'
import { withinRetention } from '../lib/retention'
import { ToastView, toastView } from '../lib/toast'
import { latestToken } from '../lib/token-store'
import { visibleTokens } from '../lib/visible-tokens'

import { isAuthorized } from './access'
import { scheduleCleanup } from './clipboard'
import { showToastInTab } from './copy'
import { copyWithFeedback, renderTab, resolveIconTheme } from './icon'
import { getTab } from './session'

/**
 * Quick Copy: the keyboard shortcut for the active tab. It copies only when exactly one token is eligible.
 * Otherwise it opens the popup, where the user chooses. The toolbar click always opens the popup and never copies.
 */

/** Fixed id: a new notification replaces the previous one instead of stacking. */
export const QUICK_COPY_NOTIFICATION_ID = 'jwt-radar-quick-copy'

const now = (): number => Temporal.Now.instant().epochMilliseconds

export async function runQuickCopy(): Promise<void> {
  const [tab] = (await chrome.tabs.query({ active: true, lastFocusedWindow: true })) as (chrome.tabs.Tab | undefined)[]

  if (tab?.id === undefined) {
    return
  }

  const origin = originOf(tab.url)
  const prefs = await getPrefs()
  const authorized = origin !== null && (await isAuthorized(origin)) && !isPausedFor(prefs.pausedOrigins, origin)
  const state = await getTab(tab.id)
  // The same visible set as the popup list and the toolbar count, so the shortcut copies what the popup shows.
  const tokens =
    state?.origin === origin
      ? visibleTokens(withinRetention(state.tokens, now(), prefs.tokenRetentionMs), now(), prefs.hideExpiredTokens)
      : []
  const action = quickCopyAction({ authorized, count: tokens.length })
  const theme = await resolveIconTheme(prefs.theme)

  if (action !== 'copy') {
    // The popup shows the reason. Only an authorized page can take a toast, so no toast on other sites.
    const opened = await openPopup()

    if (!opened && authorized && prefs.quickCopyFeedback) {
      await showToastInTab(
        tab.id,
        toastView({ tone: 'info', message: 'Open the JWT Radar popup to choose', autoClearSeconds: null, theme })
      )
    }

    return
  }

  const latest = latestToken(tokens)

  if (!latest) {
    return
  }

  const copied = await copyWithFeedback(tab.id, latest.token)

  if (copied) {
    await scheduleCleanup(latest.token, tab.id)
    await renderTab(tab.id)
  }
  if (prefs.quickCopyFeedback) {
    const view: ToastView = toastView({
      tone: copied ? 'success' : 'error',
      message: copied ? 'Token copied to clipboard' : 'Could not copy the token',
      // The delay is shown only when auto-clear is on and the copy was tracked for it.
      autoClearSeconds: copied && prefs.autoClearClipboard ? prefs.clipboardTimeoutMs / 1000 : null,
      theme,
    })

    await showToastInTab(tab.id, view)
  }
}

/** Chrome 127 and later can open the popup from a command. Returns false on older Chrome or when Chrome refuses. */
async function openPopup(): Promise<boolean> {
  try {
    await chrome.action.openPopup()

    return true
  } catch {
    return false
  }
}
