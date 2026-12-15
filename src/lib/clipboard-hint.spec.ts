import { isClipboardHintDue } from './clipboard-hint'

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
