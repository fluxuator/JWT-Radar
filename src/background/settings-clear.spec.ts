import { clearCopiedFromSettings } from './settings-clear'

describe(clearCopiedFromSettings, () => {
  it('runs the cleanup for a request from an extension page', async () => {
    const runCleanup = vi.fn(() => Promise.resolve())

    expect(await clearCopiedFromSettings({}, runCleanup)).toEqual({ ok: true })
    expect(runCleanup).toHaveBeenCalledTimes(1)
  })

  it('refuses a request from a web page tab and does not touch the clipboard', async () => {
    const runCleanup = vi.fn(() => Promise.resolve())

    expect(await clearCopiedFromSettings({ tab: { id: 7 } as chrome.tabs.Tab }, runCleanup)).toEqual({ ok: false })
    expect(runCleanup).not.toHaveBeenCalled()
  })
})
