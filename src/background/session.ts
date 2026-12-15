import { RELOAD_PREFIX, TOKENS_PREFIX } from '../lib/tab-keys'
import { TokenRecord } from '../lib/token-store'

/** Per-tab token state. Lives in chrome.storage.session only, never in local storage. */
export interface TabState {
  origin: string
  tokens: TokenRecord[]
}

const TAB_PREFIX = TOKENS_PREFIX
const tabKey = (tabId: number): string => `${TAB_PREFIX}${tabId}`

export async function getTab(tabId: number): Promise<TabState | undefined> {
  const stored = await chrome.storage.session.get(tabKey(tabId))

  return stored[tabKey(tabId)] as TabState | undefined
}

export async function setTab(tabId: number, state: TabState): Promise<void> {
  await chrome.storage.session.set({ [tabKey(tabId)]: state })
}

export async function removeTab(tabId: number): Promise<void> {
  await chrome.storage.session.remove(tabKey(tabId))
}

const reloadKey = (tabId: number): string => `${RELOAD_PREFIX}${tabId}`

/** Marks a tab whose page was open before its site was allowed, so only a reload shows earlier requests. */
export async function markNeedsReload(tabId: number): Promise<void> {
  await chrome.storage.session.set({ [reloadKey(tabId)]: true })
}

export async function needsReload(tabId: number): Promise<boolean> {
  const stored = await chrome.storage.session.get(reloadKey(tabId))

  return stored[reloadKey(tabId)] === true
}

export async function clearNeedsReload(tabId: number): Promise<void> {
  await chrome.storage.session.remove(reloadKey(tabId))
}

/** A page that starts loading is read from its first request, so its reload mark goes. */
export async function clearReloadMarkOnLoad(tabId: number, status: string | undefined): Promise<void> {
  if (status === 'loading') {
    await clearNeedsReload(tabId)
  }
}

export async function clearAllTabs(): Promise<void> {
  const all = await chrome.storage.session.get(null)
  const keys = Object.keys(all).filter((key) => key.startsWith(TAB_PREFIX))

  if (keys.length > 0) {
    await chrome.storage.session.remove(keys)
  }
}

// Token writes read-modify-write session storage. Serializing them keeps concurrent
// webRequest and content-script messages from overwriting each other.
let queue: Promise<unknown> = Promise.resolve()

export function serialize<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task)

  queue = run.catch(() => undefined)

  return run
}
