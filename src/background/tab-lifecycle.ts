import { originOf } from '../lib/origin'

import { clearTabRuntime, renderTab, scanner } from './icon'
import { clearClearedMark, clearNeedsReload, clearReloadMarkOnLoad, getTab, removeTab, serialize } from './session'

/**
 * A tab navigated or changed its loading state. A new origin clears its tokens. Chrome hides the URL of tabs without
 * host access, so status events matter too: a hidden URL gives origin null, which never matches a recorded origin.
 */
export async function handleTabUpdated(
  tabId: number,
  changeInfo: { url?: string; status?: string },
  tab: { url?: string }
): Promise<void> {
  if (changeInfo.url === undefined && changeInfo.status === undefined) {
    return
  }
  await serialize(async () => {
    if (changeInfo.url !== undefined) {
      scanner.cancel(tabId)
    }
    await clearReloadMarkOnLoad(tabId, changeInfo.status)

    const state = await getTab(tabId)
    const origin = originOf(tab.url)

    if (state && state.origin !== origin) {
      await removeTab(tabId)
      await clearClearedMark(tabId)
      clearTabRuntime(tabId)
    }
    await renderTab(tabId)
  })
}

/** A closed tab leaves nothing behind: its tokens, its reload mark and its runtime state. */
export async function handleTabRemoved(tabId: number): Promise<void> {
  clearTabRuntime(tabId)
  await serialize(async () => {
    await removeTab(tabId)
    await clearNeedsReload(tabId)
    await clearClearedMark(tabId)
  })
}
