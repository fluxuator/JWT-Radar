import { FALLBACK_ICON_THEME, iconThemeFor } from '@fluxuator/plugwright/lib'

describe('iconThemeFor', () => {
  it('uses the explicit appearance regardless of the OS setting', () => {
    expect(iconThemeFor('light', true)).toBe('light')
    expect(iconThemeFor('dark', false)).toBe('dark')
    expect(iconThemeFor('dark', undefined)).toBe('dark')
  })

  it('follows the mirrored OS preference for System', () => {
    expect(iconThemeFor('system', true)).toBe('dark')
    expect(iconThemeFor('system', false)).toBe('light')
  })

  it('falls back to the high-contrast set when System is not yet known', () => {
    expect(iconThemeFor('system', undefined)).toBe(FALLBACK_ICON_THEME)
  })
})
