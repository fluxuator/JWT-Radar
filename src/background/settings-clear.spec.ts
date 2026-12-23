import { fakeChrome } from '../testing/fake-chrome'

import { clearCopiedFromSettings } from './settings-clear'

const SETTINGS = 'chrome-extension://test/options.html'

beforeEach(() => {
  vi.stubGlobal('chrome', fakeChrome().chrome)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(clearCopiedFromSettings, () => {
  it('runs the cleanup for the Settings page, which Chrome opens in a tab', async () => {
    const runCleanup = vi.fn(() => Promise.resolve('cleared' as const))
    const sender = {
      id: 'test',
      url: SETTINGS,
      tab: { id: 3 } as chrome.tabs.Tab,
    }

    expect(await clearCopiedFromSettings(sender, runCleanup)).toEqual({ ok: true, outcome: 'cleared' })
    expect(runCleanup).toHaveBeenCalledTimes(1)
  })

  it('accepts the Settings page opened on a section', async () => {
    const runCleanup = vi.fn(() => Promise.resolve('unchanged' as const))

    expect(await clearCopiedFromSettings({ id: 'test', url: `${SETTINGS}#security` }, runCleanup)).toEqual({
      ok: true,
      outcome: 'unchanged',
    })
  })

  it('refuses a request from a web page and does not touch the clipboard', async () => {
    const runCleanup = vi.fn(() => Promise.resolve('cleared' as const))
    const sender = {
      id: 'test',
      url: 'https://app.example.test/',
      tab: { id: 7 } as chrome.tabs.Tab,
    }

    expect(await clearCopiedFromSettings(sender, runCleanup)).toEqual({ ok: false })
    expect(runCleanup).not.toHaveBeenCalled()
  })

  it('refuses another extension page and another extension', async () => {
    const runCleanup = vi.fn(() => Promise.resolve('cleared' as const))

    expect(
      await clearCopiedFromSettings({ id: 'test', url: 'chrome-extension://test/popup.html' }, runCleanup)
    ).toEqual({ ok: false })
    expect(await clearCopiedFromSettings({ id: 'other', url: SETTINGS }, runCleanup)).toEqual({ ok: false })
    expect(runCleanup).not.toHaveBeenCalled()
  })
})
