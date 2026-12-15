// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'

import { DEFAULT_PREFS } from '../lib/prefs'

import { SecurityCard } from './security-card'

beforeEach(() => {
  vi.stubGlobal('chrome', {
    permissions: { contains: vi.fn(() => Promise.resolve(true)), request: vi.fn(() => Promise.resolve(true)) },
    storage: { local: { get: vi.fn(() => Promise.resolve({})), set: vi.fn(() => Promise.resolve()) } },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(SecurityCard, () => {
  it('explains the clipboard timer at the top of the card, and only clears a token that is still there', () => {
    render(<SecurityCard prefs={{ ...DEFAULT_PREFS }} />)

    expect(screen.getByText(/Clipboard timeout sets how long a copied token stays on the clipboard/)).toBeTruthy()
    expect(screen.getByText(/only if the clipboard still holds the token it copied/)).toBeTruthy()
  })
})
