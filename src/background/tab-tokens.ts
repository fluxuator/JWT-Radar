import { Temporal } from 'temporal-polyfill'

import { isPausedFor } from '../lib/match-pattern'
import { TabTokensResponse } from '../lib/messages'
import { originOf } from '../lib/origin'
import { getPrefs } from '../lib/prefs'
import { withinRetention } from '../lib/retention'
import { sortForDisplay } from '../lib/token-store'

import { isAuthorized } from './access'
import { clearTabRuntime, renderTab } from './icon'
import { clearAllTabs, getTab, isCleared, markCleared, needsReload } from './session'

/** What the popup and the DevTools panel show for one tab. Tokens are listed only while the site is monitored. */
export async function listTokens(tabId: number): Promise<TabTokensResponse> {
  let tab: chrome.tabs.Tab | undefined

  try {
    tab = await chrome.tabs.get(tabId)
  } catch {
    tab = undefined
  }

  const origin = originOf(tab?.url)
  // Stored tab state, preferences and the reload mark are independent reads, so they are fetched together.
  const [state, prefs, reloadNeeded, cleared] = await Promise.all([
    getTab(tabId),
    getPrefs(),
    needsReload(tabId),
    isCleared(tabId),
  ])
  const authorized = origin !== null && (await isAuthorized(origin))
  const paused = origin !== null && isPausedFor(prefs.pausedOrigins, origin)
  const nowMs = Temporal.Now.instant().epochMilliseconds
  const tokens =
    authorized && !paused && state?.origin === origin
      ? sortForDisplay(withinRetention(state.tokens, nowMs, prefs.tokenRetentionMs)).map((record) => ({
          ...record,
          names: record.names ?? [],
        }))
      : []

  return { authorized, paused, origin, needsReload: reloadNeeded, cleared, tokens }
}

/** Clear detected tokens: every tab's list goes, and each toolbar icon is redrawn. A pending clipboard copy stays. */
export async function clearEverything(): Promise<void> {
  const tabs = await chrome.tabs.query({})

  // Tabs that held tokens get the cleared note, so the popup can say so after the list is empty.
  for (const tab of tabs) {
    if (tab.id !== undefined && ((await getTab(tab.id))?.tokens.length ?? 0) > 0) {
      await markCleared(tab.id)
    }
  }
  await clearAllTabs()

  // Runtime state is dropped at once, then each tab's icon is redrawn in parallel.
  await Promise.all(
    tabs.flatMap((tab) => {
      if (tab.id === undefined) {
        return []
      }
      clearTabRuntime(tab.id)

      return [renderTab(tab.id)]
    })
  )
}

export async function renderAll(): Promise<void> {
  const tabs = await chrome.tabs.query({})

  // Each tab has its own toolbar icon, so the redraws do not depend on each other.
  await Promise.all(tabs.flatMap((tab) => (tab.id === undefined ? [] : [renderTab(tab.id)])))
}
