import { Mock } from 'vitest'

import { diagnosticSnapshot, resetDiagnostics } from '../lib/diagnostic-errors'
import { markPopupGrant, POPUP_GRANT_KEY, POPUP_GRANT_TTL_MS } from '../lib/popup-grant'

import { afterGrant, continueAfterRestart, RESTART_KEY, restartForRequestReader, resumeAfterRestart } from './restart'

const SETTINGS_PAGE = 'chrome-extension://ext-id/options.html'
// Settings opens again with the hash that makes it show "Website added", which the restart would have closed.
const SETTINGS_URL = `${SETTINGS_PAGE}#site-added`

let local: Record<string, unknown>
let contexts: Partial<chrome.runtime.ExtensionContext>[]
let reload: Mock
let createTab: Mock
let session: Record<string, unknown>
let openPopup: Mock

beforeEach(() => {
  local = {}
  contexts = []
  reload = vi.fn()
  createTab = vi.fn(() => Promise.resolve({}))
  session = {}
  openPopup = vi.fn(() => Promise.resolve())
  vi.stubGlobal('chrome', {
    runtime: {
      ContextType: {
        TAB: 'TAB',
      },
      getURL: (path: string) => `chrome-extension://ext-id/${path}`,
      getContexts: vi.fn(() => Promise.resolve(contexts)),
      reload,
    },
    tabs: {
      get: vi.fn((tabId: number) => Promise.resolve({ id: tabId, index: 4 })),
      create: createTab,
    },
    action: { openPopup },
    storage: {
      session: {
        get: vi.fn((key: string) => Promise.resolve(key in session ? { [key]: session[key] } : {})),
        set: vi.fn((items: Record<string, unknown>) => Promise.resolve(void Object.assign(session, items))),
        remove: vi.fn((key: string) => Promise.resolve(void delete session[key])),
      },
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
    contexts = [
      {
        tabId: 12,
        windowId: 3,
        documentUrl: SETTINGS_PAGE,
      },
    ]

    await restartForRequestReader()

    expect(local[RESTART_KEY]).toEqual({
      settings: {
        windowId: 3,
        index: 4,
      },
    })
    expect(reload).toHaveBeenCalledOnce()
  })

  it('asks for the popup back when the popup asked for the grant and Settings is not open', async () => {
    await markPopupGrant()
    await restartForRequestReader()

    expect(local[RESTART_KEY]).toEqual({ popup: true })
    expect(reload).toHaveBeenCalledOnce()
  })

  it('asks for the popup back too when the popup asked for the grant while Settings was open', async () => {
    contexts = [
      {
        tabId: 12,
        windowId: 3,
        documentUrl: SETTINGS_PAGE,
      },
    ]
    await markPopupGrant()
    await restartForRequestReader()

    expect(local[RESTART_KEY]).toEqual({
      settings: {
        windowId: 3,
        index: 4,
      },
      popup: true,
    })
    expect(reload).toHaveBeenCalledOnce()
  })

  it('does not ask for the popup when the grant was made elsewhere, such as chrome://extensions', async () => {
    await restartForRequestReader()

    expect(local[RESTART_KEY]).toEqual({})
    expect(reload).toHaveBeenCalledOnce()
  })
})

describe(resumeAfterRestart, () => {
  it('reopens Settings where it was and forgets the note', async () => {
    local[RESTART_KEY] = {
      settings: {
        windowId: 3,
        index: 4,
      },
    }

    expect(await resumeAfterRestart()).toEqual({ openPopup: false })
    expect(createTab).toHaveBeenCalledWith({
      url: SETTINGS_URL,
      windowId: 3,
      index: 4,
      active: true,
    })
    expect(local).not.toHaveProperty(RESTART_KEY)
  })

  it('opens Settings in a new tab when its window closed with it', async () => {
    local[RESTART_KEY] = {
      settings: {
        windowId: 3,
        index: 4,
      },
    }
    createTab.mockRejectedValueOnce(new Error('No window with id: 3.'))

    expect(await resumeAfterRestart()).toEqual({ openPopup: false })
    expect(createTab).toHaveBeenLastCalledWith({ url: SETTINGS_URL, active: true })
  })

  it('reopens Settings in the background when the popup comes back with it', async () => {
    local[RESTART_KEY] = {
      settings: {
        windowId: 3,
        index: 4,
      },
      popup: true,
    }
    await resumeAfterRestart()

    expect(createTab).toHaveBeenCalledWith({
      url: SETTINGS_URL,
      windowId: 3,
      index: 4,
      active: false,
    })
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

describe(continueAfterRestart, () => {
  it('does nothing on a normal start', async () => {
    const reconcile = vi.fn(() => Promise.resolve())

    await continueAfterRestart(reconcile)

    expect(reconcile).not.toHaveBeenCalled()
    expect(openPopup).not.toHaveBeenCalled()
  })

  it('brings the extension in line first, and then opens the popup the restart closed', async () => {
    const order: string[] = []

    local[RESTART_KEY] = { popup: true }
    openPopup.mockImplementation(() => Promise.resolve(void order.push('popup')))
    await continueAfterRestart(() => Promise.resolve(void order.push('reconcile')))

    expect(order).toEqual(['reconcile', 'popup'])
  })

  it('opens the popup after a restart that reopened Settings for a popup grant', async () => {
    local[RESTART_KEY] = {
      settings: {
        windowId: 3,
        index: 4,
      },
      popup: true,
    }
    await continueAfterRestart(() => Promise.resolve())

    expect(openPopup).toHaveBeenCalledOnce()
  })

  it('opens no popup after a restart that reopened Settings', async () => {
    local[RESTART_KEY] = {
      settings: {
        windowId: 3,
        index: 4,
      },
    }
    await continueAfterRestart(() => Promise.resolve())

    expect(openPopup).not.toHaveBeenCalled()
  })

  it('opens no popup after a restart for a grant made elsewhere', async () => {
    local[RESTART_KEY] = {}
    await continueAfterRestart(() => Promise.resolve())

    expect(openPopup).not.toHaveBeenCalled()
  })

  it('carries on when Chrome refuses to open the popup, for example before Chrome 127', async () => {
    local[RESTART_KEY] = { popup: true }
    openPopup.mockRejectedValueOnce(new Error('openPopup is not available'))
    resetDiagnostics()

    await expect(continueAfterRestart(() => Promise.resolve())).resolves.toBeUndefined()
    expect(diagnosticSnapshot()).toEqual([
      {
        component: 'popup',
        code: 'OPEN_FAILED',
        count: 1,
      },
    ])
  })

  it('does not open the popup when reconcile fails, and lets the caller record it', async () => {
    local[RESTART_KEY] = { popup: true }

    await expect(continueAfterRestart(() => Promise.reject(new Error('sync failed')))).rejects.toThrow('sync failed')
    expect(openPopup).not.toHaveBeenCalled()
  })
})

describe(afterGrant, () => {
  const added = ['https://app.example.test/*']

  it('opens the popup again after a later grant that the popup asked for, with no restart', async () => {
    await markPopupGrant()
    await afterGrant(added, true)

    expect(openPopup).toHaveBeenCalledOnce()
    expect(reload).not.toHaveBeenCalled()
  })

  it('opens the popup only once for one grant', async () => {
    await markPopupGrant()
    await afterGrant(added, true)
    await afterGrant(added, true)

    expect(openPopup).toHaveBeenCalledOnce()
  })

  it('leaves the popup closed after a later grant made anywhere else, such as chrome://extensions', async () => {
    await afterGrant(added, true)

    expect(openPopup).not.toHaveBeenCalled()
  })

  it('leaves the popup closed when the mark is older than two minutes', async () => {
    session[POPUP_GRANT_KEY] = Date.now() - POPUP_GRANT_TTL_MS - 1000
    await afterGrant(added, true)

    expect(openPopup).not.toHaveBeenCalled()
  })

  it('counts a refusal of Chrome to open the popup, and carries on', async () => {
    await markPopupGrant()
    openPopup.mockRejectedValueOnce(new Error('No window is focused'))
    resetDiagnostics()

    await expect(afterGrant(added, true)).resolves.toBeUndefined()
    expect(diagnosticSnapshot()).toEqual([
      {
        component: 'popup',
        code: 'OPEN_FAILED',
        count: 1,
      },
    ])
  })

  it('restarts the extension on the first grant, and leaves the popup to the restart', async () => {
    await markPopupGrant()
    await afterGrant(added, false)

    expect(reload).toHaveBeenCalledOnce()
    expect(local[RESTART_KEY]).toEqual({ popup: true })
    expect(openPopup).not.toHaveBeenCalled()
  })

  it('does nothing when no site was added', async () => {
    await markPopupGrant()
    await afterGrant([], true)
    await afterGrant([], false)

    expect(openPopup).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })
})
