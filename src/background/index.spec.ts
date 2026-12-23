import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

const mocks = vi.hoisted(() => ({
  handleRequest: vi.fn(() => Promise.resolve()),
  handleCandidates: vi.fn(() => Promise.resolve()),
  readerStatus: vi.fn(() => Promise.resolve({ reading: true })),
  listTokens: vi.fn(() => Promise.resolve({ tokens: [] })),
  clearEverything: vi.fn(() => Promise.resolve()),
  removeToken: vi.fn(() => Promise.resolve()),
  renderAll: vi.fn(() => Promise.resolve()),
  renderTab: vi.fn(() => Promise.resolve()),
  handleExpiryAlarm: vi.fn(() => Promise.resolve()),
  reconcile: vi.fn(() => Promise.resolve()),
  markOpenTabs: vi.fn(() => Promise.resolve()),
  handleTabUpdated: vi.fn(() => Promise.resolve()),
  handleTabRemoved: vi.fn(() => Promise.resolve()),
  runQuickCopy: vi.fn(() => Promise.resolve()),
  runCleanup: vi.fn(() => Promise.resolve()),
  scheduleCleanup: vi.fn(() => Promise.resolve()),
  disarmCleanup: vi.fn(() => Promise.resolve()),
  clearCopiedFromSettings: vi.fn(() => Promise.resolve({ ok: true })),
  afterGrant: vi.fn(() => Promise.resolve()),
  continueAfterRestart: vi.fn(() => Promise.resolve()),
  recordDiagnostic: vi.fn(),
}))

vi.mock('./recorder', () => ({
  handleRequest: mocks.handleRequest,
  handleCandidates: mocks.handleCandidates,
  readerStatus: mocks.readerStatus,
}))
vi.mock('./tab-tokens', () => ({
  listTokens: mocks.listTokens,
  clearEverything: mocks.clearEverything,
  removeToken: mocks.removeToken,
  renderAll: mocks.renderAll,
}))
vi.mock('./icon', () => ({ renderTab: mocks.renderTab, handleExpiryAlarm: mocks.handleExpiryAlarm }))
vi.mock('./reconcile', () => ({ reconcile: mocks.reconcile, markOpenTabs: mocks.markOpenTabs }))
vi.mock('./tab-lifecycle', () => ({
  handleTabUpdated: mocks.handleTabUpdated,
  handleTabRemoved: mocks.handleTabRemoved,
}))
vi.mock('./quick-copy', () => ({ runQuickCopy: mocks.runQuickCopy }))
vi.mock('./clipboard', () => ({
  CLEANUP_ALARM: 'clipboard-cleanup',
  runCleanup: mocks.runCleanup,
  scheduleCleanup: mocks.scheduleCleanup,
  disarmCleanup: mocks.disarmCleanup,
}))
vi.mock('./settings-clear', () => ({ clearCopiedFromSettings: mocks.clearCopiedFromSettings }))
vi.mock('./restart', () => ({
  afterGrant: mocks.afterGrant,
  continueAfterRestart: mocks.continueAfterRestart,
}))
vi.mock('../lib/diagnostic-errors', () => ({
  recordDiagnostic: mocks.recordDiagnostic,
  diagnosticSnapshot: () => ({}),
}))

type Handler = (...args: unknown[]) => unknown

const only = (event: { listeners: Set<(...args: unknown[]) => void> }): Handler => [...event.listeners][0]
const settle = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })

let fake: FakeChrome

async function start(grants: string[] = []): Promise<void> {
  fake = fakeChrome({ grants })
  vi.stubGlobal('chrome', fake.chrome)
  vi.resetModules()
  await import('.')
  await settle()
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('service worker wiring', () => {
  it('hands every request header event to the recorder', async () => {
    await start()

    const details = { tabId: 3, requestHeaders: [] }

    fake.spies.webRequest.onBeforeSendHeaders.fire(details)

    expect(mocks.handleRequest).toHaveBeenCalledWith(details)
    expect(fake.spies.webRequest.onBeforeSendHeaders.addListener).toHaveBeenCalledWith(
      expect.any(Function),
      { urls: ['http://*/*', 'https://*/*'] },
      ['requestHeaders']
    )
  })

  it('records a diagnostic when reading a request fails', async () => {
    await start()
    mocks.handleRequest.mockRejectedValueOnce(new Error('boom'))

    fake.spies.webRequest.onBeforeSendHeaders.fire({ tabId: 3 })
    await settle()

    expect(mocks.recordDiagnostic).toHaveBeenCalledWith('request-reader', 'REQUEST_HANDLING_FAILED')
  })

  it.each([
    ['list-tokens', { type: 'list-tokens', tabId: 2 }, mocks.listTokens, { tokens: [] }],
    ['clear-tokens', { type: 'clear-tokens' }, mocks.clearEverything, { ok: true }],
    [
      'remove-token',
      {
        type: 'remove-token',
        tabId: 2,
        token: 'a.b.c',
      },
      mocks.removeToken,
      { ok: true },
    ],
    ['clear-copied-token', { type: 'clear-copied-token' }, mocks.clearCopiedFromSettings, { ok: true }],
    ['reader-status', { type: 'reader-status' }, mocks.readerStatus, { reading: true }],
  ])('answers %s asynchronously', async (_name, message, handler, response) => {
    await start()

    const sendResponse = vi.fn()

    expect(only(fake.spies.runtime.onMessage)(message, {}, sendResponse)).toBe(true)
    await settle()

    expect(handler).toHaveBeenCalled()
    expect(sendResponse).toHaveBeenCalledWith(response)
  })

  it('passes page candidates on without keeping the channel open', async () => {
    await start()

    const message = {
      type: 'candidates',
      source: 'cookie',
      values: [],
      names: [],
    }
    const sender = {
      tab: { id: 1 },
    }

    expect(only(fake.spies.runtime.onMessage)(message, sender, vi.fn())).toBe(false)
    expect(mocks.handleCandidates).toHaveBeenCalledWith(message, sender)
  })

  it('answers diagnostics at once with the error counters and uptime', async () => {
    await start()

    const sendResponse = vi.fn()

    expect(only(fake.spies.runtime.onMessage)({ type: 'diagnostics' }, {}, sendResponse)).toBe(false)
    expect(sendResponse).toHaveBeenCalledWith({ errors: {}, uptimeMs: expect.any(Number) as number })
  })

  it('schedules the clipboard cleanup for a copied token and redraws its tab', async () => {
    await start()

    only(fake.spies.runtime.onMessage)(
      {
        type: 'copied-token',
        token: 'a.b.c',
        tabId: 6,
      },
      {},
      vi.fn()
    )
    await settle()

    expect(mocks.scheduleCleanup).toHaveBeenCalledWith('a.b.c', 6, { origin: undefined, copyId: undefined })
    expect(mocks.renderTab).toHaveBeenCalledWith(6)
  })

  it('redraws all tabs when a toolbar preference changes', async () => {
    await start()

    await fake.chrome.storage.local.set({ showTokenCount: false })

    expect(mocks.renderAll).toHaveBeenCalled()
  })

  it('ignores session storage and unrelated preferences for the toolbar', async () => {
    await start()

    await fake.chrome.storage.session.set({ showTokenCount: false })
    await fake.chrome.storage.local.set({ clipboardHintSeen: true })

    expect(mocks.renderAll).not.toHaveBeenCalled()
  })

  it('marks open tabs of a site that got a new related host', async () => {
    await start()
    fake.local.relatedOrigins = { 'https://app.example.test/*': [] }

    await fake.chrome.storage.local.set({
      relatedOrigins: { 'https://app.example.test/*': ['https://api.example.test'] },
    })

    await vi.waitFor(() => expect(mocks.markOpenTabs).toHaveBeenCalledWith(['https://app.example.test/*']))
  })

  it('ignores a failed read of the preferences after a related host change', async () => {
    await start()

    const get = vi.spyOn(fake.chrome.storage.local, 'get')

    get.mockRejectedValueOnce(new Error('storage unavailable'))

    await fake.chrome.storage.local.set({
      relatedOrigins: { 'https://app.example.test/*': ['https://api.example.test'] },
    })
    await vi.waitFor(() => expect(get).toHaveBeenCalled())

    expect(mocks.markOpenTabs).not.toHaveBeenCalled()
  })

  it('does not mark tabs when a related host is only removed', async () => {
    await start()
    fake.local.relatedOrigins = { 'https://app.example.test/*': ['https://api.example.test'] }

    await fake.chrome.storage.local.set({
      relatedOrigins: { 'https://app.example.test/*': [] },
    })

    expect(mocks.markOpenTabs).not.toHaveBeenCalled()
  })

  it('stops the pending clipboard cleanup when auto-clear is turned off', async () => {
    await start()

    await fake.chrome.storage.local.set({ autoClearClipboard: false })

    expect(mocks.disarmCleanup).toHaveBeenCalled()
  })

  it('runs the cleanup on its alarm and redraws the tab it belonged to', async () => {
    await start()
    fake.session['clipboard:pending'] = { tabId: 8 }

    fake.spies.alarms.onAlarm.fire({ name: 'clipboard-cleanup' })
    await settle()

    expect(mocks.runCleanup).toHaveBeenCalled()
    expect(mocks.renderTab).toHaveBeenCalledWith(8)
  })

  it('hands every alarm to the expiry handler, which redraws the tab of its own alarms', async () => {
    await start()

    fake.spies.alarms.onAlarm.fire({ name: 'jwt-radar-expiry:8' })
    await settle()

    expect(mocks.handleExpiryAlarm).toHaveBeenCalledWith('jwt-radar-expiry:8')
  })

  it('ignores other alarms', async () => {
    await start()

    fake.spies.alarms.onAlarm.fire({ name: 'other' })
    await settle()

    expect(mocks.runCleanup).not.toHaveBeenCalled()
  })

  it.each([
    ['quick-copy', mocks.runQuickCopy],
    ['clear-detected-tokens', mocks.clearEverything],
    ['clear-copied-token', mocks.runCleanup],
  ])('runs the %s command', async (command, handler) => {
    await start()

    fake.spies.commands.onCommand.fire(command)
    await settle()

    expect(handler).toHaveBeenCalled()
  })

  it('hands tab updates and closes to the tab lifecycle', async () => {
    await start()

    const tab = { id: 5 }

    fake.spies.tabs.onUpdated.fire(5, { status: 'loading' }, tab)
    fake.spies.tabs.onRemoved.fire(5)

    expect(mocks.handleTabUpdated).toHaveBeenCalledWith(5, { status: 'loading' }, tab)
    expect(mocks.handleTabRemoved).toHaveBeenCalledWith(5)
  })

  it('reconciles on install and on browser start', async () => {
    await start()

    fake.spies.runtime.onInstalled.fire()
    fake.spies.runtime.onStartup.fire()
    await settle()

    expect(mocks.reconcile).toHaveBeenCalledTimes(2)
    expect(mocks.reconcile).toHaveBeenCalledWith([])
  })

  it('reconciles removed sites', async () => {
    await start(['https://app.example.test/*'])

    fake.spies.permissions.onRemoved.fire({ origins: ['https://app.example.test/*'] })
    await settle()

    expect(mocks.reconcile).toHaveBeenCalledWith(['https://app.example.test/*'])
  })

  it('hands a grant to afterGrant after syncing, flagged as the first when the worker had no host access', async () => {
    await start()

    fake.spies.permissions.onAdded.fire({ origins: ['https://app.example.test/*'] })
    await settle()

    expect(mocks.reconcile).toHaveBeenCalledWith(['https://app.example.test/*'])
    expect(mocks.afterGrant).toHaveBeenCalledWith(['https://app.example.test/*'], false)
  })

  it('tells afterGrant that the worker already had host access, so a later grant needs no restart', async () => {
    await start(['https://old.example.test/*'])

    fake.spies.permissions.onAdded.fire({ origins: ['https://app.example.test/*'] })
    await settle()

    expect(mocks.afterGrant).toHaveBeenCalledWith(['https://app.example.test/*'], true)
  })

  it('records a diagnostic when syncing the content scripts fails', async () => {
    await start()
    mocks.reconcile.mockRejectedValueOnce(new Error('boom'))

    fake.spies.runtime.onInstalled.fire()
    await settle()

    expect(mocks.recordDiagnostic).toHaveBeenCalledWith('content-scripts', 'CONTENT_SCRIPT_SYNC_FAILED')
  })

  it('reconciles every grant after a restart', async () => {
    await start(['https://app.example.test/*'])

    const [continuation] = mocks.continueAfterRestart.mock.calls[0] as unknown as [() => Promise<void>]

    await continuation()

    expect(mocks.reconcile).toHaveBeenCalledWith(['https://app.example.test/*'])
  })
})
