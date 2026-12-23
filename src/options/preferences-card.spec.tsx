// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { DEFAULT_PREFS, Prefs } from '../lib/prefs'
import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { PreferencesCard } from './preferences-card'

let fake: FakeChrome

beforeEach(() => {
  fake = fakeChrome()
  vi.stubGlobal('chrome', fake.chrome)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.theme
})

const renderCard = (prefs: Partial<Prefs> = {}) => render(<PreferencesCard prefs={{ ...DEFAULT_PREFS, ...prefs }} />)

describe(PreferencesCard, () => {
  it('shows the stored toggles', () => {
    renderCard({
      quickCopyFeedback: false,
      animateOnDetection: true,
      showTokenCount: false,
    })

    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Quick Copy feedback' }).checked).toBe(false)
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Radar animation' }).checked).toBe(true)
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Show token count' }).checked).toBe(false)
  })

  it.each([
    ['Quick Copy feedback', 'quickCopyFeedback'],
    ['Radar animation', 'animateOnDetection'],
    ['Show token count', 'showTokenCount'],
    ['Hide expired tokens', 'hideExpiredTokens'],
  ] as const)('stores %s when it is toggled', async (label, key) => {
    renderCard({ [key]: true })

    await userEvent.click(screen.getByRole('checkbox', { name: label }))

    await waitFor(() => expect(fake.local[key]).toBe(false))
  })

  it('marks the stored appearance as selected', () => {
    renderCard({ theme: 'light' })

    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Light' }).checked).toBe(true)
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'System' }).checked).toBe(false)
  })

  it('applies a chosen appearance to the page at once and stores it', async () => {
    renderCard({ theme: 'system' })

    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    await waitFor(() => expect(fake.local.theme).toBe('dark'))
  })
})
