import { isClipboardHintDue, takeClipboardTip } from './clipboard-hint'

describe(isClipboardHintDue, () => {
  it('is due once after a copy while auto-clear is off', () => {
    expect(isClipboardHintDue({ autoClearClipboard: false, clipboardHintSeen: false })).toBe(true)
  })

  it('is not due again after it was shown', () => {
    expect(isClipboardHintDue({ autoClearClipboard: false, clipboardHintSeen: true })).toBe(false)
  })

  it('is not due while auto-clear is already on', () => {
    expect(isClipboardHintDue({ autoClearClipboard: true, clipboardHintSeen: false })).toBe(false)
  })
})

describe(takeClipboardTip, () => {
  let stored: Record<string, unknown>

  beforeEach(() => {
    stored = {}
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn(() => Promise.resolve({ ...stored })),
          set: vi.fn((patch: Record<string, unknown>) => {
            Object.assign(stored, patch)

            return Promise.resolve()
          }),
        },
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the tip on the first call only, and records it', async () => {
    expect(await takeClipboardTip()).toBe(true)
    expect(stored.clipboardHintSeen).toBe(true)
    expect(await takeClipboardTip()).toBe(false)
  })

  it('does not show the tip while auto-clear is on', async () => {
    stored.autoClearClipboard = true

    expect(await takeClipboardTip()).toBe(false)
    expect(stored.clipboardHintSeen).toBeUndefined()
  })
})
