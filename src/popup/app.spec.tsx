// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { TabTokensResponse } from '../lib/messages'
import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { App } from './app'

// Synthetic JWT, not a real credential.
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'
const SITE = 'https://app.example.test'
const TAB_ID = 4

let fake: FakeChrome
let data: TabTokensResponse

const allowed = (overrides: Partial<TabTokensResponse> = {}): TabTokensResponse => ({
  authorized: true,
  paused: false,
  origin: SITE,
  needsReload: false,
  cleared: false,
  tokens: [],
  ...overrides,
})

beforeEach(() => {
  fake = fakeChrome({ tabs: [{ id: TAB_ID, url: `${SITE}/page`, active: true } as chrome.tabs.Tab] })
  fake.spies.runtime.sendMessage.mockImplementation((message) =>
    Promise.resolve((message as { type: string }).type === 'list-tokens' ? data : undefined)
  )
  vi.stubGlobal('chrome', fake.chrome)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
  data = allowed()
})

afterEach(() => {
  // Unmount first: the popup removes its Chrome listeners on unmount, so chrome must still be there.
  cleanup()
  vi.unstubAllGlobals()
})

const renderApp = () => render(<App version="1.2.3" />)

describe(App, () => {
  it('shows Unsupported page on a tab JWT Radar cannot read', async () => {
    fake.tabs[0].url = 'chrome://settings/'
    renderApp()

    expect(await screen.findByText('Unsupported page')).toBeTruthy()
  })

  it('asks Chrome for the site permission from the Enable button', async () => {
    data = allowed({ authorized: false })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Enable for this site' }))

    expect(fake.spies.permissions.request).toHaveBeenCalledWith({ origins: [`${SITE}/*`] })
  })

  it('reloads the tab from Reload required', async () => {
    data = allowed({ needsReload: true })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Reload page' }))

    expect(fake.spies.tabs.reload).toHaveBeenCalledWith(TAB_ID)
  })

  it('says the tokens were cleared when the user cleared them, without a reload button', async () => {
    data = allowed({ cleared: true })
    renderApp()

    expect(
      await screen.findByText('Tokens were cleared. If the site sends them only when it loads, reload the page.')
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Reload page' })).toBeNull()
  })

  it('pauses the site from the waiting view, before any token is found', async () => {
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Pause monitoring' }))

    await waitFor(() => expect(fake.local.pausedOrigins).toEqual([SITE]))
  })

  it('resumes a paused site', async () => {
    fake.local.pausedOrigins = [SITE]
    data = allowed({ paused: true })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Resume monitoring' }))

    await waitFor(() => expect(fake.local.pausedOrigins).toEqual([]))
  })

  it('opens Settings on the site Related hosts panel', async () => {
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Manage related hosts' }))

    expect(fake.spies.tabs.create).toHaveBeenCalledWith({
      url: `chrome-extension://test/options/options.html#related=${encodeURIComponent(`${SITE}/*`)}`,
    })
  })

  it('redraws when the reload mark appears, so a page allowed a moment ago asks for a reload', async () => {
    renderApp()
    await screen.findByText('Waiting for JWT tokens')

    data = allowed({ needsReload: true })
    await fake.chrome.storage.session.set({ [`reload:${TAB_ID}`]: true })

    expect(await screen.findByText('Reload required')).toBeTruthy()
  })

  it('removes one token, asks the background for it and redraws the list without it', async () => {
    const OTHER = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIyIn0.c2lnbmF0dXJlMg'

    data = allowed({
      tokens: [
        { token: JWT, sources: ['header'], names: [], firstSeen: 1, lastSeen: 1 },
        { token: OTHER, sources: ['header'], names: [], firstSeen: 1, lastSeen: 1 },
      ],
    })
    fake.spies.runtime.sendMessage.mockImplementation((message) => {
      if ((message as { type: string }).type === 'remove-token') {
        data = allowed({ tokens: data.tokens.filter((record) => record.token !== JWT) })

        return Promise.resolve({ ok: true })
      }

      return Promise.resolve(data)
    })
    renderApp()

    await userEvent.click((await screen.findAllByRole('button', { name: 'Remove token' }))[0])

    expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({ type: 'remove-token', tabId: TAB_ID, token: JWT })
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove token' })).toHaveLength(1))
  })

  it('copies a token, reports it to the background and shows the one-time clipboard tip', async () => {
    const writeText = vi.fn(() => Promise.resolve())

    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    data = allowed({ tokens: [{ token: JWT, sources: ['header'], names: [], firstSeen: 1, lastSeen: 1 }] })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: /Token/ }))

    expect(writeText).toHaveBeenCalledWith(JWT)
    expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({ type: 'copied-token', token: JWT, tabId: TAB_ID })
    expect(await screen.findByText('Automatically clear copied tokens after a delay.')).toBeTruthy()
    expect(fake.local.clipboardHintSeen).toBe(true)
  })
})
