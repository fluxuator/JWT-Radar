// @vitest-environment jsdom
import { render, screen } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { DEFAULT_PREFS } from '../lib/prefs'

import { SecurityCard } from './security-card'

beforeEach(() => {
  vi.stubGlobal('chrome', {
    permissions: {
      contains: vi.fn(() => Promise.resolve(true)),
      request: vi.fn(() => Promise.resolve(true)),
    },
    storage: {
      local: {
        get: vi.fn(() => Promise.resolve({})),
        set: vi.fn(() => Promise.resolve()),
      },
    },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe(SecurityCard, () => {
  it('explains the clipboard timer at the top of the card, and only clears a token that is still there', () => {
    render(<SecurityCard prefs={{ ...DEFAULT_PREFS }} />)

    expect(screen.getByText(/Clipboard timeout sets how long a copied token stays on the clipboard/)).toBeTruthy()
    expect(screen.getByText(/only if the clipboard still holds the token it copied/)).toBeTruthy()
  })

  it('focuses the auto-clear switch and drops the hash when opened from the popup tip', async () => {
    window.history.replaceState(null, '', '/#security')
    render(<SecurityCard prefs={{ ...DEFAULT_PREFS }} />)

    // Space acts on the focused control, so a clipboard permission request proves the switch had the focus.
    await userEvent.keyboard(' ')

    expect(chrome.permissions.request).toHaveBeenCalledTimes(1)
    expect(window.location.hash).toBe('')
  })

  it('leaves the focus alone without the hash', async () => {
    render(<SecurityCard prefs={{ ...DEFAULT_PREFS }} />)
    await userEvent.keyboard(' ')

    expect(chrome.permissions.request).not.toHaveBeenCalled()
  })
})
