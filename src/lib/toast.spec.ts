import { TOAST_DURATION_MS, toastPalette, toastView } from './toast'

describe('toastView', () => {
  it('shows the auto-clear delay only when a copy was tracked for it', () => {
    expect(
      toastView({
        tone: 'success',
        message: 'Token copied to clipboard',
        autoClearSeconds: 60,
        theme: 'light',
      }).detail
    ).toBe('Auto-clear in 60 seconds')
    expect(
      toastView({
        tone: 'success',
        message: 'Token copied to clipboard',
        autoClearSeconds: null,
        theme: 'light',
      }).detail
    ).toBeNull()
  })

  it('dismisses after 2.5 seconds', () => {
    expect(TOAST_DURATION_MS).toBe(2500)
    expect(
      toastView({
        tone: 'error',
        message: 'Could not copy the token',
        autoClearSeconds: null,
        theme: 'dark',
      }).durationMs
    ).toBe(2500)
  })

  it('takes its colours from the theme it is drawn for', () => {
    expect(toastPalette('light').background).toBe('#ffffff')
    expect(toastPalette('dark').background).toBe('#232327')
  })
})
