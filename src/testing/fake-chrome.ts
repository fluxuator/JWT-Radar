import { isWithinPattern } from '../lib/match-pattern'

/**
 * A small in-memory `chrome` for specs of background and page modules. Storage areas keep real values and fire
 * onChanged, permissions answer `contains` from the granted patterns, and tabs are a plain list. Everything else is a
 * spy that does nothing. Install it with `vi.stubGlobal('chrome', fake.chrome)`.
 */
export interface FakeChrome {
  chrome: typeof chrome
  /** The same object as `chrome`, typed as its spies, so specs can assert on calls and set return values. */
  spies: FakeApi
  local: Record<string, unknown>
  session: Record<string, unknown>
  grants: string[]
  tabs: chrome.tabs.Tab[]
}

type Listener = (...args: unknown[]) => void

function event() {
  const listeners = new Set<Listener>()

  return {
    listeners,
    addListener: vi.fn((listener: Listener) => listeners.add(listener)),
    removeListener: vi.fn((listener: Listener) => listeners.delete(listener)),
    fire: (...args: unknown[]) => listeners.forEach((listener) => listener(...args)),
  }
}

interface State {
  local: Record<string, unknown>
  session: Record<string, unknown>
  grants: string[]
  tabs: chrome.tabs.Tab[]
}

function buildApi(state: State) {
  const onChanged = event()

  const area = (name: 'local' | 'session') => {
    const data = () => state[name]

    return {
      get: vi.fn((keys?: string | string[] | null) => {
        if (keys === null || keys === undefined) {
          return Promise.resolve({ ...data() })
        }

        const list = Array.isArray(keys) ? keys : [keys]

        return Promise.resolve(Object.fromEntries(list.filter((key) => key in data()).map((key) => [key, data()[key]])))
      }),
      set: vi.fn((items: Record<string, unknown>) => {
        const changes = Object.fromEntries(
          Object.entries(items).map(([key, value]) => [key, { oldValue: data()[key], newValue: value }])
        )

        Object.assign(data(), items)
        onChanged.fire(changes, name)

        return Promise.resolve()
      }),
      remove: vi.fn((keys: string | string[]) => {
        const present = (Array.isArray(keys) ? keys : [keys]).filter((key) => key in data())
        const changes = Object.fromEntries(present.map((key) => [key, { oldValue: data()[key] }]))

        present.forEach((key) => delete data()[key])
        if (present.length > 0) {
          onChanged.fire(changes, name)
        }

        return Promise.resolve()
      }),
    }
  }

  const covered = (origin: string): boolean =>
    state.grants.some((grant) => grant === origin || isWithinPattern(origin, grant))

  const api = {
    storage: { local: area('local'), session: area('session'), onChanged },
    permissions: {
      contains: vi.fn(({ origins = [] }: { origins?: string[] }) => Promise.resolve(origins.every(covered))),
      getAll: vi.fn(() => Promise.resolve({ origins: [...state.grants] })),
      request: vi.fn(() => Promise.resolve(true)),
      remove: vi.fn(() => Promise.resolve(true)),
      onAdded: event(),
      onRemoved: event(),
    },
    tabs: {
      get: vi.fn((tabId: number) => {
        const tab = state.tabs.find((item) => item.id === tabId)

        return tab ? Promise.resolve(tab) : Promise.reject(new Error(`No tab with id: ${tabId}.`))
      }),
      query: vi.fn(() => Promise.resolve([...state.tabs])),
      create: vi.fn(() => Promise.resolve({})),
      reload: vi.fn(() => Promise.resolve()),
      onUpdated: event(),
      onRemoved: event(),
    },
    scripting: {
      executeScript: vi.fn(() => Promise.resolve([])),
      getRegisteredContentScripts: vi.fn(() => Promise.resolve([] as chrome.scripting.RegisteredContentScript[])),
      registerContentScripts: vi.fn(() => Promise.resolve()),
      unregisterContentScripts: vi.fn(() => Promise.resolve()),
    },
    action: {
      setIcon: vi.fn(() => Promise.resolve()),
      setTitle: vi.fn(() => Promise.resolve()),
      setBadgeText: vi.fn(() => Promise.resolve()),
      setBadgeBackgroundColor: vi.fn(() => Promise.resolve()),
      setBadgeTextColor: vi.fn(() => Promise.resolve()),
      openPopup: vi.fn(() => Promise.resolve()),
    },
    runtime: {
      id: 'test',
      getURL: vi.fn((path: string) => `chrome-extension://test/${path}`),
      sendMessage: vi.fn<(message: unknown) => Promise<unknown>>(() => Promise.resolve(undefined)),
      openOptionsPage: vi.fn(() => Promise.resolve()),
      getManifest: vi.fn(() => ({ version: '0.0.0' })),
      onMessage: event(),
      onInstalled: event(),
      onStartup: event(),
    },
    webRequest: { onBeforeSendHeaders: event() },
    alarms: {
      onAlarm: event(),
      create: vi.fn(() => Promise.resolve()),
      clear: vi.fn(() => Promise.resolve(true)),
    },
    commands: { getAll: vi.fn(() => Promise.resolve([] as chrome.commands.Command[])), onCommand: event() },
    devtools: {
      inspectedWindow: { tabId: state.tabs[0]?.id ?? 1 },
      panels: { create: vi.fn(() => Promise.resolve({})) },
    },
  }

  return api
}

export type FakeApi = ReturnType<typeof buildApi>

export function fakeChrome(init: Partial<State> = {}): FakeChrome {
  const state: State = {
    local: init.local ?? {},
    session: init.session ?? {},
    grants: init.grants ?? [],
    tabs: init.tabs ?? [],
  }
  const api = buildApi(state)

  return { chrome: api as unknown as typeof chrome, spies: api, ...state }
}
