import { Mock } from 'vitest'

import { RESTART_KEY, restartForRequestReader, resumeAfterRestart } from './restart'

const SETTINGS_URL = 'chrome-extension://ext-id/options/options.html'

let local: Record<string, unknown>
let contexts: Partial<chrome.runtime.ExtensionContext>[]
let reload: Mock
let createTab: Mock

beforeEach(() => {
  local = {}
  contexts = []
  reload = vi.fn()
  createTab = vi.fn(() => Promise.resolve({}))
  vi.stubGlobal('chrome', {
    runtime: {
      ContextType: { TAB: 'TAB' },
      getURL: (path: string) => `chrome-extension://ext-id/${path}`,
      getContexts: vi.fn(() => Promise.resolve(contexts)),
      reload,
    },
    tabs: {
      get: vi.fn((tabId: number) => Promise.resolve({ id: tabId, index: 4 })),
      create: createTab,
    },
    storage: {
      local: {
        get: vi.fn((key: string) => Promise.resolve(key in local ? { [key]: local[key] } : {})),
        set: vi.fn((items: Record<string, unknown>) => Promise.resolve(void Object.assign(local, items))),
        remove: vi.fn((key: string) => Promise.resolve(void delete local[key])),
      },
    },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(restartForRequestReader, () => {
  it('remembers where Settings was open, then reloads the extension', async () => {
    contexts = [{ tabId: 12, windowId: 3, documentUrl: SETTINGS_URL }]

    await restartForRequestReader()

    expect(local[RESTART_KEY]).toEqual({ settings: { windowId: 3, index: 4 } })
    expect(reload).toHaveBeenCalledOnce()
  })

  it('reloads without a Settings position when Settings is not open', async () => {
    await restartForRequestReader()

    expect(local[RESTART_KEY]).toEqual({ popup: true })
    expect(reload).toHaveBeenCalledOnce()
  })
})

describe(resumeAfterRestart, () => {
  it('reopens Settings where it was and forgets the note', async () => {
    local[RESTART_KEY] = { settings: { windowId: 3, index: 4 } }

    expect(await resumeAfterRestart()).toEqual({ openPopup: false })
    expect(createTab).toHaveBeenCalledWith({ url: SETTINGS_URL, windowId: 3, index: 4, active: true })
    expect(local).not.toHaveProperty(RESTART_KEY)
  })

  it('opens Settings in a new tab when its window closed with it', async () => {
    local[RESTART_KEY] = { settings: { windowId: 3, index: 4 } }
    createTab.mockRejectedValueOnce(new Error('No window with id: 3.'))

    expect(await resumeAfterRestart()).toEqual({ openPopup: false })
    expect(createTab).toHaveBeenLastCalledWith({ url: SETTINGS_URL, active: true })
  })

  it('opens no tab, and asks for the popup, after a restart that had no Settings open', async () => {
    local[RESTART_KEY] = { popup: true }

    expect(await resumeAfterRestart()).toEqual({ openPopup: true })
    expect(createTab).not.toHaveBeenCalled()
  })

  it('does nothing on a normal start', async () => {
    expect(await resumeAfterRestart()).toBeNull()
    expect(createTab).not.toHaveBeenCalled()
  })
})
