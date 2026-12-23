// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { TabTokensResponse, TokenListItem } from '../lib/messages'
import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { PanelApp } from './panel-app'

const base64Url = (value: unknown): string =>
  btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')

// Synthetic JWTs, not real credentials.
const jwt = (payload: Record<string, unknown>): string =>
  [base64Url({ alg: 'HS256', typ: 'JWT' }), base64Url(payload), 'c2ln'].join('.')

const ADMIN = jwt({ sub: 'admin-user', exp: 4102444800 })
const GUEST = jwt({ sub: 'guest-user', exp: 4102444800 })
const TAB_ID = 7

const item = (token: string, name: string): TokenListItem =>
  ({
    token,
    sources: ['local-storage'],
    names: [name],
    firstSeen: 1,
    lastSeen: 2,
  }) as unknown as TokenListItem

const allowed = (tokens: TokenListItem[] = []): TabTokensResponse => ({
  authorized: true,
  paused: false,
  origin: 'https://app.example.test',
  needsReload: false,
  unsupported: false,
  cleared: false,
  tokens,
})

let fake: FakeChrome
let data: TabTokensResponse

beforeEach(() => {
  fake = fakeChrome()
  data = allowed()
  fake.spies.runtime.sendMessage.mockImplementation(() => Promise.resolve(data))
  vi.stubGlobal('chrome', fake.chrome)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const tokenList = () => within(screen.getByRole('list'))

describe(PanelApp, () => {
  it('asks the background for the tokens of the inspected tab', async () => {
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)

    expect(await screen.findByText('Waiting for JWT tokens')).toBeTruthy()
    expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({ type: 'list-tokens', tabId: TAB_ID })
  })

  it('lists the tokens and selects the first one', async () => {
    data = allowed([item(ADMIN, 'admin.token'), item(GUEST, 'guest.token')])
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)

    expect(await screen.findByText('Detected tokens (2)')).toBeTruthy()
    expect((await tokenList().findByRole('button', { name: /^admin.token/ })).getAttribute('aria-current')).toBe('true')
  })

  it('selects another token from the list', async () => {
    data = allowed([item(ADMIN, 'admin.token'), item(GUEST, 'guest.token')])
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)

    await userEvent.click(await tokenList().findByText('guest.token'))

    expect(
      tokenList()
        .getByRole('button', { name: /^guest.token/ })
        .getAttribute('aria-current')
    ).toBe('true')
  })

  it('filters the list by claim text', async () => {
    data = allowed([item(ADMIN, 'admin.token'), item(GUEST, 'guest.token')])
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await tokenList().findByText('admin.token')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Filter tokens' }), 'GUEST-user')

    expect(tokenList().queryByText('admin.token')).toBeNull()
    expect(tokenList().getByText('guest.token')).toBeTruthy()
  })

  it('filters by what the row shows: the key name, the short hash and the source', async () => {
    data = allowed([item(ADMIN, 'demo:token:1'), item(GUEST, 'demo:token:2')])
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await tokenList().findByText('demo:token:1')

    const filter = screen.getByRole('searchbox', { name: 'Filter tokens' })

    await userEvent.type(filter, 'token:2')
    expect(tokenList().queryByText('demo:token:1')).toBeNull()
    expect(tokenList().getByText('demo:token:2')).toBeTruthy()

    await userEvent.clear(filter)
    await userEvent.type(filter, 'local storage')
    expect(tokenList().getByText('demo:token:1')).toBeTruthy()
  })

  it('picks up new tokens on the next poll', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await screen.findByText('Detected tokens (0)')

    data = allowed([item(ADMIN, 'admin.token')])
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(await screen.findByText('Detected tokens (1)')).toBeTruthy()
  })

  it('reloads the list from the Refresh button', async () => {
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await screen.findByText('Detected tokens (0)')
    data = allowed([item(ADMIN, 'admin.token')])

    await userEvent.click(screen.getByRole('button', { name: 'Refresh tokens' }))

    expect(await screen.findByText('Detected tokens (1)')).toBeTruthy()
  })

  it('shows the empty state of a site that is not allowed', async () => {
    data = { ...allowed(), authorized: false }
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)

    expect(await screen.findByText('Enable JWT detection')).toBeTruthy()
  })

  it('decodes a pasted token in the manual decoder without sending it anywhere', async () => {
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await screen.findByText('Detected tokens (0)')

    const before = fake.spies.runtime.sendMessage.mock.calls.length

    await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Raw JWT' }), GUEST)
    await userEvent.click(screen.getByRole('button', { name: 'Decode' }))

    expect(screen.getByText('Decoded successfully')).toBeTruthy()
    expect(screen.getByText('Signature not verified')).toBeTruthy()
    expect(fake.spies.runtime.sendMessage.mock.calls.length).toBe(before)
  })

  it('says why a pasted value is not a JWT', async () => {
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await screen.findByText('Detected tokens (0)')

    await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Raw JWT' }), 'not-a-token')
    await userEvent.click(screen.getByRole('button', { name: 'Decode' }))

    expect(screen.getByText('Invalid JWT. Check the token format and try again.')).toBeTruthy()
  })

  it('trims surrounding whitespace and line breaks before decoding', async () => {
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await screen.findByText('Detected tokens (0)')

    await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Raw JWT' }), `\t  ${GUEST}\n`)
    await userEvent.click(screen.getByRole('button', { name: 'Decode' }))

    expect(screen.getByText('Decoded successfully')).toBeTruthy()
  })

  it('drops the decoded result when the input changes, and Clear empties both', async () => {
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await screen.findByText('Detected tokens (0)')

    await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Raw JWT' }), GUEST)
    await userEvent.click(screen.getByRole('button', { name: 'Decode' }))
    expect(screen.getByText('Decoded successfully')).toBeTruthy()

    await userEvent.type(screen.getByRole('textbox', { name: 'Raw JWT' }), 'x')
    expect(screen.queryByText('Decoded successfully')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Raw JWT' }).value).toBe('')
    expect(screen.queryByText('Decoded successfully')).toBeNull()
  })

  it('keeps the manual input when switching to a detected token and back', async () => {
    data = allowed([item(ADMIN, 'admin.token')])
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await tokenList().findByRole('button', { name: /^admin.token/ })

    await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Raw JWT' }), GUEST)

    await userEvent.click(tokenList().getByRole('button', { name: /^admin.token/ }))
    expect(screen.queryByRole('textbox', { name: 'Raw JWT' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Raw JWT' }).value).toBe(GUEST)
  })

  it('keeps manual tokens out of the detected list and its counter', async () => {
    data = allowed([item(ADMIN, 'admin.token')])
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await tokenList().findByRole('button', { name: /^admin.token/ })

    await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Raw JWT' }), GUEST)
    await userEvent.click(screen.getByRole('button', { name: 'Decode' }))

    expect(screen.getByText('Detected tokens (1)')).toBeTruthy()
    expect(tokenList().getAllByRole('button', { name: /^admin.token/ })).toHaveLength(1)
  })

  it('removes a detected token through the background, from its own button', async () => {
    data = allowed([item(ADMIN, 'admin.token')])
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
    await tokenList().findByRole('button', { name: /^admin.token/ })

    await userEvent.click(screen.getByRole('button', { name: 'Remove token' }))

    expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({
      type: 'remove-token',
      tabId: TAB_ID,
      token: ADMIN,
    })
  })

  it('selects either the manual decoder or a detected token, never both', async () => {
    data = allowed([item(ADMIN, 'admin.token')])
    render(<PanelApp version="1.2.3" tabId={TAB_ID} />)

    const row = await tokenList().findByRole('button', { name: /^admin.token/ })

    expect(row.getAttribute('aria-current')).toBe('true')

    await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))

    expect(row.getAttribute('aria-current')).toBeNull()
    expect(screen.getByRole('button', { name: /Manual decoder/ }).getAttribute('aria-current')).toBe('true')
    expect(screen.queryByText('Paste a token')).toBeNull()
  })
  describe('on a page that is not HTTP or HTTPS', () => {
    const unsupported = (): TabTokensResponse => ({
      ...allowed(),
      authorized: false,
      origin: null,
      unsupported: true,
    })

    it('says the page is unsupported, with no filter, Refresh or enable prompt, and keeps the heading and decoder', async () => {
      data = unsupported()
      render(<PanelApp version="1.2.3" tabId={TAB_ID} />)

      expect(await screen.findByText('Unsupported page')).toBeTruthy()
      expect(screen.queryByText('Enable JWT detection')).toBeNull()
      expect(screen.queryByRole('searchbox', { name: 'Filter tokens' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Refresh tokens' })).toBeNull()
      expect(screen.getByText('Detected tokens (0)')).toBeTruthy()
      expect(screen.getAllByRole('button', { name: /Manual decoder/ })).toHaveLength(1)
    })

    it('opens the manual decoder from the button, and only then', async () => {
      data = unsupported()
      render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
      expect(screen.queryByRole('textbox', { name: 'Raw JWT' })).toBeNull()

      await userEvent.click(await screen.findByRole('button', { name: 'Open manual decoder' }))

      expect(await screen.findByRole('textbox', { name: 'Raw JWT' })).toBeTruthy()
    })

    it('follows the tab between supported and unsupported pages without touching the manual input', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      render(<PanelApp version="1.2.3" tabId={TAB_ID} />)
      await screen.findByText('Waiting for JWT tokens')
      await userEvent.click(screen.getByRole('button', { name: /Manual decoder/ }))
      await userEvent.type(await screen.findByRole('textbox'), 'abc')

      data = unsupported()
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000)
      })
      await waitFor(() => expect(screen.queryByRole('searchbox', { name: 'Filter tokens' })).toBeNull())
      expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('abc')

      data = allowed()
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000)
      })
      expect(await screen.findByRole('searchbox', { name: 'Filter tokens' })).toBeTruthy()
    })
  })
})
