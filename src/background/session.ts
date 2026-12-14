import { TokenRecord } from '../lib/token-store'

/** Per-tab token state. Lives in chrome.storage.session only, never in local storage. */
export interface TabState {
  origin: string
  tokens: TokenRecord[]
}

const TAB_PREFIX = 'tokens:'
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
