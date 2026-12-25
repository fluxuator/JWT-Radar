// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the radar is aria-hidden SVG with no role or name */
import { cleanup, render, screen, waitFor, within } from '@testing-library/preact'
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
const entry = (token: string): TokenListItem => ({
  token,
  sources: ['header'],
  names: [],
  firstSeen: 1,
  lastSeen: 1,
})

const SITE = 'https://app.example.test'
const TAB_ID = 4

let fake: FakeChrome
let data: TabTokensResponse

const allowed = (overrides: Partial<TabTokensResponse> = {}): TabTokensResponse => ({
  authorized: true,
  paused: false,
  origin: SITE,
  needsReload: false,
  unsupported: false,
  cleared: false,
  tokens: [],
  ...overrides,
})

beforeEach(() => {
  fake = fakeChrome({
    tabs: [
      {
        id: TAB_ID,
        url: `${SITE}/page`,
        active: true,
      } as chrome.tabs.Tab,
    ],
  })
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

    await userEvent.click(await screen.findByRole('button', { name: 'Allow this website' }))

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
      await screen.findByText(
        'You cleared the tokens. If the website sends tokens only when it loads, reload the page.'
      )
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Reload page' })).toBeNull()
  })

  it('pauses the site from the waiting view, before any token is found', async () => {
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Waiting for JWT tokens: Pause scanning' }))

    await waitFor(() => expect(fake.local.pausedOrigins).toEqual([SITE]))
  })

  it('resumes a paused site', async () => {
    fake.local.pausedOrigins = [SITE]
    data = allowed({ paused: true })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Scanning off: Resume scanning' }))

    await waitFor(() => expect(fake.local.pausedOrigins).toEqual([]))
  })

  it('resumes a site paused by an entry without its port, and keeps the pauses of other sites', async () => {
    fake.tabs[0].url = `${SITE}:8443/page`
    fake.local.pausedOrigins = [SITE, 'https://other.test']
    data = allowed({ paused: true })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Scanning off: Resume scanning' }))

    await waitFor(() => expect(fake.local.pausedOrigins).toEqual(['https://other.test']))
  })

  it('opens Settings on the site Related hosts panel', async () => {
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: 'Manage related hosts' }))

    expect(fake.spies.tabs.create).toHaveBeenCalledWith({
      url: `chrome-extension://test/options.html#related=${encodeURIComponent(`${SITE}/*`)}`,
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

  it('takes the compact layout while expired tokens are shown and gives the normal one back when they are hidden', async () => {
    data = allowed({ tokens: [entry(FUTURE), entry(EXPIRED)] })

    const { container } = renderApp()
    const compact = () => container.querySelector('.stack.is-compact') !== null

    expect(await screen.findAllByRole('button', { name: /^Token / })).toHaveLength(1)
    expect(compact()).toBe(false)
    expect(container.querySelector('.devtools-info')?.getAttribute('aria-hidden')).toBeNull()

    const radar = container.querySelector('.token-radar')

    await userEvent.click(screen.getByRole('button', { name: 'Show 1 expired token' }))

    expect(compact()).toBe(true)
    expect(container.querySelector('.devtools-info')?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('[data-pw=popup-state-action].is-adaptive.is-compact')).not.toBeNull()
    expect(document.body.classList.contains('is-held')).toBe(true)
    // The same radar element keeps running: it is resized, not replaced.
    expect(container.querySelector('.token-radar')).toBe(radar)

    await userEvent.click(screen.getByRole('button', { name: 'Hide expired tokens' }))

    expect(compact()).toBe(false)
    expect(container.querySelector('.devtools-info')?.getAttribute('aria-hidden')).toBeNull()
    expect(container.querySelector('.token-radar')).toBe(radar)
  })

  it('takes the compact layout for a long list of active tokens, without any toggle', async () => {
    data = allowed({ tokens: [1, 2, 3, 4].map((n) => entry(jwtWith({ sub: `user-${n}`, exp: 9_999_999_999 }))) })

    const { container } = renderApp()

    expect(await screen.findAllByRole('button', { name: /^Token / })).toHaveLength(4)
    expect(container.querySelector('.stack.is-compact')).not.toBeNull()
    expect(screen.getByRole('button', { name: /^Pause scanning/ })).toBeTruthy()
  })

  it('keeps the hidden expired tokens on the radar as grey markers, beside the coloured active ones', async () => {
    data = allowed({ tokens: [entry(FUTURE), entry(EXPIRED), entry(NO_EXP)] })

    const { container } = renderApp()

    expect(await screen.findAllByRole('button', { name: /^Token / })).toHaveLength(2)
    expect(container.querySelectorAll('.token-radar-marker')).toHaveLength(3)
    expect(container.querySelectorAll('.token-radar-marker.is-inactive')).toHaveLength(1)
  })

  it('draws only grey markers when every token has expired', async () => {
    data = allowed({ tokens: [entry(EXPIRED), entry(EXPIRED_TWO)] })

    const { container } = renderApp()

    expect(await screen.findByText('No active tokens')).toBeTruthy()
    expect(container.querySelectorAll('.token-radar-marker.is-inactive')).toHaveLength(2)
    expect(container.querySelectorAll('.token-radar-marker:not(.is-inactive)')).toHaveLength(0)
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

    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    data = allowed({
      tokens: [
        {
          token: JWT,
          sources: ['header'],
          names: [],
          firstSeen: 1,
          lastSeen: 1,
        },
      ],
    })
    renderApp()

    await userEvent.click(await screen.findByRole('button', { name: /Copy token/ }))

    expect(writeText).toHaveBeenCalledWith(JWT)
    expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'copied-token',
      token: JWT,
      tabId: TAB_ID,
    })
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

    const radar = await screen.findByRole('button', { name: 'Pause scanning' })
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

      fake.session[PENDING_KEY] = {
        fingerprint: await fingerprintOf(FUTURE),
        deadlineMs,
        tabId: TAB_ID,
      }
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

      // The card says it, and so does the heading row, in its live region.
      expect(await screen.findAllByText('Clipboard cleared')).toHaveLength(2)
      expect(screen.getByRole('status').textContent).toBe('Clipboard cleared')
      await waitFor(() => expect(screen.queryByText('Clipboard cleared')).toBeNull(), { timeout: 3500 })
      expect(screen.getByRole('status').textContent).toBe('')
      expect(screen.getByRole('button', { name: /Remove detected token/ })).toBeTruthy()
    })

    it('does not confirm a cleanup that is old, belongs to another token, or came from the Manual decoder', async () => {
      const fingerprint = await fingerprintOf(FUTURE)

      for (const result of [
        {
          fingerprint,
          origin: 'detected',
          clearedAt: Date.now() - 10_000,
        },
        {
          fingerprint: '0000000000000000',
          origin: 'detected',
          clearedAt: Date.now(),
        },
        {
          fingerprint,
          origin: 'manual',
          clearedAt: Date.now(),
        },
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

  describe('clipboard feedback', () => {
    // The result sits at the top, in the heading row. The one-time clipboard tip is a status too, further down.
    const feedbackRegion = () => screen.getAllByRole('status')[0]

    it('says Copied to clipboard in the heading row after a real copy, and removes it after two seconds', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn(() => Promise.resolve()) },
        configurable: true,
      })
      data = allowed({ tokens: [entry(FUTURE)] })
      renderApp()

      await userEvent.click(await screen.findByRole('button', { name: /Copy token/ }))

      const status = feedbackRegion()

      expect(await within(status).findByText('Copied to clipboard')).toBeTruthy()
      await waitFor(() => expect(status.textContent).toBe(''), { timeout: 3500 })
    })

    it('never says the copy worked when the clipboard write failed', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn(() => Promise.reject(new Error('denied'))) },
        configurable: true,
      })
      data = allowed({ tokens: [entry(FUTURE)] })
      renderApp()

      await userEvent.click(await screen.findByRole('button', { name: /Copy token/ }))

      expect(await screen.findByText('Could not copy. Try again.')).toBeTruthy()
      expect(screen.queryByText('Copied to clipboard')).toBeNull()
    })

    it('shows the latest result: a cleanup after a copy replaces Copied to clipboard', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: vi.fn(() => Promise.resolve()) },
        configurable: true,
      })
      data = allowed({ tokens: [entry(FUTURE)] })
      renderApp()

      await userEvent.click(await screen.findByRole('button', { name: /Copy token/ }))
      expect(await screen.findByText('Copied to clipboard')).toBeTruthy()

      await fake.chrome.storage.session.set({
        [CLEANUP_RESULT_KEY]: {
          fingerprint: await fingerprintOf(FUTURE),
          origin: 'detected',
          clearedAt: Date.now() + 1,
        },
      })

      await waitFor(() => expect(feedbackRegion().textContent).toBe('Clipboard cleared'))
    })
  })

  describe('pause and resume', () => {
    /** The background answers the way it does for real: the paused flag follows the stored preference. */
    const followPausedPreference = () =>
      fake.spies.runtime.sendMessage.mockImplementation((message) =>
        Promise.resolve(
          (message as { type: string }).type === 'list-tokens'
            ? { ...data, paused: ((fake.local.pausedOrigins ?? []) as string[]).some((origin) => origin === SITE) }
            : undefined
        )
      )

    it('keeps the token list, the heading and the DevTools hint when the site is paused', async () => {
      fake.local.pausedOrigins = [SITE]
      data = allowed({ paused: true, tokens: [entry(FUTURE), entry(NO_EXP)] })
      renderApp()

      expect(await screen.findByText('Detected tokens')).toBeTruthy()
      expect(screen.getByLabelText('2 tokens')).toBeTruthy()
      expect(screen.getAllByRole('button', { name: /Copy token/ })).toHaveLength(2)
      expect(screen.getAllByRole('button', { name: /Remove detected token/ })).toHaveLength(2)
      expect(screen.getByText('Detailed inspection in DevTools')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Resume scanning' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Pause scanning' })).toBeNull()
      expect(screen.queryByTestId('empty-state')).toBeNull()
    })

    it('changes the website status from Scanning on to Scanning off and back', async () => {
      followPausedPreference()
      data = allowed({ tokens: [entry(FUTURE)] })
      renderApp()

      expect(await screen.findByText('Scanning on')).toBeTruthy()
      await userEvent.click(screen.getByRole('button', { name: 'Pause scanning' }))
      expect(await screen.findByText('Scanning off')).toBeTruthy()
      expect(screen.queryByText('Scanning on')).toBeNull()

      await userEvent.click(screen.getByRole('button', { name: 'Resume scanning' }))
      expect(await screen.findByText('Scanning on')).toBeTruthy()
      expect(screen.queryByText('Scanning off')).toBeNull()
    })

    it('keeps the same cards while pausing and resuming repeatedly', async () => {
      followPausedPreference()
      data = allowed({ tokens: [entry(FUTURE), entry(NO_EXP)] })
      renderApp()

      const cards = await screen.findAllByRole('button', { name: /Copy token/ })

      for (const label of ['Pause scanning', 'Resume scanning', 'Pause scanning', 'Resume scanning']) {
        await userEvent.click(screen.getByRole('button', { name: label }))
        await screen.findByRole('button', {
          name: label === 'Pause scanning' ? 'Resume scanning' : 'Pause scanning',
        })
        // The cards are the same DOM nodes: pausing never rebuilds the list.
        expect(screen.getAllByRole('button', { name: /Copy token/ })).toEqual(cards)
      }
    })

    it('removes a token from a paused site', async () => {
      fake.local.pausedOrigins = [SITE]
      data = allowed({ paused: true, tokens: [entry(FUTURE)] })
      renderApp()

      await userEvent.click(await screen.findByRole('button', { name: /Remove detected token/ }))

      expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({
        type: 'remove-token',
        tabId: TAB_ID,
        token: FUTURE,
      })
    })

    it('shows the clipboard countdown on a paused site', async () => {
      fake.local.pausedOrigins = [SITE]
      fake.session[PENDING_KEY] = {
        fingerprint: await fingerprintOf(FUTURE),
        deadlineMs: Date.now() + 45_000,
        tabId: TAB_ID,
      }
      data = allowed({ paused: true, tokens: [entry(FUTURE)] })
      renderApp()

      expect(await screen.findByText('Clear in')).toBeTruthy()
    })

    it('pauses and resumes a site without tokens in place', async () => {
      followPausedPreference()
      renderApp()

      await userEvent.click(await screen.findByRole('button', { name: 'Waiting for JWT tokens: Pause scanning' }))
      expect(await screen.findByRole('button', { name: 'Scanning off: Resume scanning' })).toBeTruthy()
      expect(screen.getByText('Scanning off', { selector: '.status-label span' })).toBeTruthy()
      expect(screen.getByText('Missing tokens?')).toBeTruthy()

      await userEvent.click(screen.getByRole('button', { name: 'Scanning off: Resume scanning' }))
      expect(await screen.findByRole('button', { name: 'Waiting for JWT tokens: Pause scanning' })).toBeTruthy()
    })

    it('does not ask a paused site for a reload', async () => {
      fake.local.pausedOrigins = [SITE]
      data = allowed({ paused: true, needsReload: true })
      renderApp()

      expect(await screen.findByRole('button', { name: 'Scanning off: Resume scanning' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Reload page' })).toBeNull()
    })
  })
})
