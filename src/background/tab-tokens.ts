import { isPausedFor } from '@fluxuator/plugwright/lib'
import { Temporal } from 'temporal-polyfill'

import { TabTokensResponse } from '../lib/messages'
import { originOf } from '../lib/origin'
import { getPrefs } from '../lib/prefs'
import { withinRetention } from '../lib/retention'
import { sortForDisplay } from '../lib/token-store'

import { isAuthorized } from './access'
import { clearTabRuntime, renderTab } from './icon'
import { clearAllTabs, getTab, isCleared, markCleared, needsReload, serialize, setTab } from './session'

/**
 * What the popup and the DevTools panel show for one tab. A paused site keeps its tokens in the list: pausing stops
 * new detections only. Expiry, retention and the clipboard cleanup run the same way as before the pause.
 */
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
    authorized && state?.origin === origin
      ? sortForDisplay(withinRetention(state.tokens, nowMs, prefs.tokenRetentionMs)).map((record) => ({
          ...record,
          names: record.names ?? [],
        }))
      : []

  return {
    authorized,
    paused,
    origin,
    unsupported: origin === null,
    needsReload: reloadNeeded,
    cleared,
    tokens,
  }
}

/** Clear detected tokens: every tab's list goes, and each toolbar icon is redrawn. A pending clipboard copy stays. */
export async function clearEverything(): Promise<void> {
  const tabs = await chrome.tabs.query({})

  // Tabs that held tokens get the cleared note, so the popup can say so after the list is empty.
  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id !== undefined && ((await getTab(tab.id))?.tokens.length ?? 0) > 0) {
        await markCleared(tab.id)
      }
    })
  )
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

/**
 * Removes one detected token from one tab's list. Only that stored detection record goes: the site stays allowed,
 * monitoring stays on, and the token can be detected again later. A pending clipboard cleanup is not touched.
 */
export async function removeToken(tabId: number, token: string): Promise<void> {
  await serialize(async () => {
    const state = await getTab(tabId)

    if (state?.tokens.some((record) => record.token === token)) {
      await setTab(tabId, { ...state, tokens: state.tokens.filter((record) => record.token !== token) })
    }
  })
  await renderTab(tabId)
}

export async function renderAll(): Promise<void> {
  const tabs = await chrome.tabs.query({})

  // Each tab has its own toolbar icon, so the redraws do not depend on each other.
  await Promise.all(tabs.flatMap((tab) => (tab.id === undefined ? [] : [renderTab(tab.id)])))
}
