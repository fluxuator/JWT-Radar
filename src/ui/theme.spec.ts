// @vitest-environment jsdom
import { applyTheme, followThemePreference, mirrorSystemTheme } from '@fluxuator/plugwright/lib'

import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

let fake: FakeChrome

beforeEach(() => {
  fake = fakeChrome()
  vi.stubGlobal('chrome', fake.chrome)
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute('data-theme')
})

describe(applyTheme, () => {
  it('sets an explicit theme and leaves "system" to the CSS media query', () => {
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    applyTheme('system')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })
})

describe(mirrorSystemTheme, () => {
  it('stores the OS dark-mode and reduced-motion flags, and again when either changes', () => {
    const queries = new Map<string, { matches: boolean; listener?: () => void }>()

    vi.stubGlobal('matchMedia', (query: string) => {
      const entry = { matches: query.includes('dark'), listener: undefined as (() => void) | undefined }

      queries.set(query, entry)

      return {
        get matches() {
          return entry.matches
        },
        addEventListener: (_type: string, listener: () => void) => {
          entry.listener = listener
        },
      }
    })

    mirrorSystemTheme()
    expect(fake.local).toEqual({ systemDark: true, reducedMotion: false })

    const motion = queries.get('(prefers-reduced-motion: reduce)')

    if (motion) {
      motion.matches = true
      motion.listener?.()
    }
    expect(fake.local.reducedMotion).toBe(true)
  })
})

describe(followThemePreference, () => {
  it('applies a theme saved by another extension page', async () => {
    followThemePreference()
    await fake.chrome.storage.local.set({ theme: 'light' })

    await vi.waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
  })

  it('ignores other keys and other areas', async () => {
    followThemePreference()
    await fake.chrome.storage.local.set({ showTokenCount: false })
    await fake.chrome.storage.session.set({ theme: 'dark' })

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })
})
