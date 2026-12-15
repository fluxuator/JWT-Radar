// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'

import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { OptionsPage } from './options-page'

const SITE = 'https://app.example.test/*'

let fake: FakeChrome

beforeEach(() => {
  fake = fakeChrome({ grants: [SITE] })
  vi.stubGlobal('chrome', fake.chrome)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe(OptionsPage, () => {
  it('shows the allowed websites from Chrome once storage and permissions are read', async () => {
    render(<OptionsPage version="1.2.3" />)

    expect(await screen.findByText(SITE)).toBeTruthy()
  })

  it('applies the stored theme to the page', async () => {
    fake.local.theme = 'dark'
    render(<OptionsPage version="1.2.3" />)
    await screen.findByText(SITE)

    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('reloads when a site is granted in Chrome', async () => {
    render(<OptionsPage version="1.2.3" />)
    await screen.findByText(SITE)

    fake.grants.push('https://other.example.test/*')
    act(() => fake.spies.permissions.onAdded.fire({ origins: ['https://other.example.test/*'] }))

    expect(await screen.findByText('https://other.example.test/*')).toBeTruthy()
  })

  it('reloads when another page changes a preference', async () => {
    render(<OptionsPage version="1.2.3" />)
    await screen.findByText(SITE)

    await act(() => fake.chrome.storage.local.set({ theme: 'dark' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('removes its Chrome listeners when it closes', async () => {
    const { unmount } = render(<OptionsPage version="1.2.3" />)

    await screen.findByText(SITE)

    unmount()

    expect(fake.spies.permissions.onAdded.listeners.size).toBe(0)
    expect(fake.spies.permissions.onRemoved.listeners.size).toBe(0)
  })
})
