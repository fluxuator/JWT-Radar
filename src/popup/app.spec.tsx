// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { CLEANUP_RESULT_KEY, fingerprintOf, PENDING_KEY } from '../lib/clipboard-cleanup'
import { TabTokensResponse, TokenListItem } from '../lib/messages'
import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { App } from './app'

// Synthetic JWT, not a real credential.
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'
// Synthetic JWTs, not real credentials. Only the exp claim decides visibility.
const jwtWith = (payload: Record<string, unknown>) =>
  `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.c2lnbmF0dXJl`
const FUTURE = jwtWith({ sub: 'valid', exp: 9_999_999_999 })
const EXPIRED = jwtWith({ sub: 'old', exp: 1 })
const EXPIRED_TWO = jwtWith({ sub: 'older', exp: 2 })
const NO_EXP = jwtWith({ sub: 'no-exp' })
const entry = (token: string): TokenListItem => ({ token, sources: ['header'], names: [], firstSeen: 1, lastSeen: 1 })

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

    await userEvent.click(await screen.findByRole('button', { name: 'Waiting for JWT tokens: Pause monitoring' }))

    await waitFor(() => expect(fake.local.pausedOrigins).toEqual([SITE]))
  })

  it('resumes a paused site', async () => {
    fake.local.pausedOrigins = [SITE]
    data = allowed({ paused: true })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Monitoring paused: Resume monitoring' }))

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

  it('hides expired tokens by default, keeps the ones without exp, and offers to show the expired', async () => {
    data = allowed({ tokens: [entry(FUTURE), entry(EXPIRED), entry(NO_EXP)] })
    renderApp()

    expect(await screen.findAllByRole('button', { name: /^Token / })).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Show 1 expired token' }))

    expect(screen.getAllByRole('button', { name: /^Token / })).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: 'Hide expired tokens' }))

    expect(screen.getAllByRole('button', { name: /^Token / })).toHaveLength(2)
  })

  it('shows expired tokens normally, with no toggle, when the preference is off', async () => {
    fake.local.hideExpiredTokens = false
    data = allowed({ tokens: [entry(FUTURE), entry(EXPIRED)] })
    renderApp()

    expect(await screen.findAllByRole('button', { name: /^Token / })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /expired token/ })).toBeNull()
  })

  it('hides a token while the popup is open, as soon as its exp claim passes', async () => {
    const soon = jwtWith({ sub: 'soon', exp: Math.floor(Date.now() / 1000) + 1 })

    data = allowed({ tokens: [entry(FUTURE), entry(soon)] })
    renderApp()

    expect(await screen.findAllByRole('button', { name: /^Token / })).toHaveLength(2)
    expect(await screen.findByRole('button', { name: 'Show 1 expired token' }, { timeout: 4000 })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^Token / })).toHaveLength(1)
  })

  it('says there are no active tokens, not Waiting, when every token has expired', async () => {
    data = allowed({ tokens: [entry(EXPIRED), entry(EXPIRED_TWO)] })
    renderApp()

    expect(await screen.findByText('No active tokens')).toBeTruthy()
    expect(screen.getByText('All detected tokens have expired.')).toBeTruthy()
    expect(screen.queryByText('Waiting for JWT tokens')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Show 2 expired tokens' }))

    expect(screen.getAllByRole('button', { name: /^Token / })).toHaveLength(2)
  })

  it('copies a token, reports it to the background and shows the one-time clipboard tip', async () => {
    const writeText = vi.fn(() => Promise.resolve())

    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    data = allowed({ tokens: [{ token: JWT, sources: ['header'], names: [], firstSeen: 1, lastSeen: 1 }] })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: /Copy token/ }))

    expect(writeText).toHaveBeenCalledWith(JWT)
    expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({ type: 'copied-token', token: JWT, tabId: TAB_ID })
    expect(await screen.findByText('Automatically clear copied tokens after a delay.')).toBeTruthy()
    expect(fake.local.clipboardHintSeen).toBe(true)
  })

  it('removes one token from the cache with the background message, and says nothing about the website', async () => {
    data = allowed({ tokens: [entry(FUTURE)] })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: /Remove detected token/ }))

    expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'remove-token',
      tabId: TAB_ID,
      token: FUTURE,
    })
  })

  it('puts the website row after the radar and directly before the footer', async () => {
    data = allowed({ tokens: [entry(FUTURE)] })
    renderApp()

    const radar = await screen.findByRole('button', { name: 'Pause monitoring' })
    const site = screen.getByText('app.example.test')
    const footer = screen.getByText('Local processing only.')

    expect(radar.compareDocumentPosition(site) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(site.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // The row is its own element: it is not inside the radar's button.
    expect(radar.contains(site)).toBe(false)
  })

  it('shows the website row below the heading, not above the first token', async () => {
    data = allowed({ tokens: [entry(FUTURE)] })
    renderApp()

    const heading = await screen.findByText('Detected tokens')
    const site = screen.getByText('app.example.test')

    expect(site.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
  })

  describe('clipboard countdown', () => {
    it('turns Copy and Remove into one countdown pill while a cleanup is pending', async () => {
      const deadlineMs = Date.now() + 45_000

      fake.session[PENDING_KEY] = { fingerprint: await fingerprintOf(FUTURE), deadlineMs, tabId: TAB_ID }
      data = allowed({ tokens: [entry(FUTURE)] })
      renderApp()

      expect(await screen.findByText('Clear in')).toBeTruthy()
      expect(screen.getByRole('img', { name: /cleared from the clipboard/ })).toBeTruthy()
      // The covered Remove button is inert: out of the tab order and unclickable until the pill is gone.
      expect(screen.getByRole('button', { name: /Remove detected token/, hidden: true }).hasAttribute('inert')).toBe(
        true
      )
    })

    it('shows Clipboard cleared for the token that was cleared, and restores Copy and Remove after it', async () => {
      fake.session[CLEANUP_RESULT_KEY] = {
        fingerprint: await fingerprintOf(FUTURE),
        origin: 'detected',
        clearedAt: Date.now(),
      }
      data = allowed({ tokens: [entry(FUTURE)] })
      renderApp()

      expect(await screen.findByText('Clipboard cleared')).toBeTruthy()
      await waitFor(() => expect(screen.queryByText('Clipboard cleared')).toBeNull(), { timeout: 3500 })
      expect(screen.getByRole('button', { name: /Remove detected token/ })).toBeTruthy()
    })

    it('does not confirm a cleanup that is old, belongs to another token, or came from the Manual decoder', async () => {
      const fingerprint = await fingerprintOf(FUTURE)

      for (const result of [
        { fingerprint, origin: 'detected', clearedAt: Date.now() - 10_000 },
        { fingerprint: '0000000000000000', origin: 'detected', clearedAt: Date.now() },
        { fingerprint, origin: 'manual', clearedAt: Date.now() },
      ]) {
        fake.session[CLEANUP_RESULT_KEY] = result
        data = allowed({ tokens: [entry(FUTURE)] })

        const { unmount } = renderApp()

        await screen.findByRole('button', { name: /Copy token/ })
        expect(screen.queryByText('Clipboard cleared')).toBeNull()
        unmount()
      }
    })
  })
})
