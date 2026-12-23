// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { ShortcutsCard } from './shortcuts-card'

let fake: FakeChrome

const TOKENS = {
  'tokens:3': {
    origin: 'https://app.example.test',
    tokens: [{ token: 'a.b.c' }],
  },
}
const PENDING = {
  'clipboard:pending': {
    fingerprint: '0123456789abcdef',
    deadline: null,
    tabId: 3,
  },
}

const clearTokens = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Clear detected tokens now' })
const clearCopied = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Clear copied token now' })

beforeEach(() => {
  fake = fakeChrome()
  fake.spies.runtime.sendMessage.mockResolvedValue({ ok: true })
  vi.stubGlobal('chrome', fake.chrome)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe(ShortcutsCard, () => {
  it('clears detected tokens from the card with the same message as the shortcut', async () => {
    Object.assign(fake.session, TOKENS)
    render(<ShortcutsCard />)
    await waitFor(() => expect(clearTokens().disabled).toBe(false))

    await userEvent.click(clearTokens())

    await waitFor(() => expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({ type: 'clear-tokens' }))
  })

  it('clears the copied token from the card with its own message', async () => {
    Object.assign(fake.session, PENDING)
    render(<ShortcutsCard />)
    await waitFor(() => expect(clearCopied().disabled).toBe(false))

    await userEvent.click(clearCopied())

    await waitFor(() => expect(fake.spies.runtime.sendMessage).toHaveBeenCalledWith({ type: 'clear-copied-token' }))
  })

  it('disables both actions and says why while there is nothing to clear', async () => {
    render(<ShortcutsCard />)
    await screen.findAllByText('Not assigned')

    expect(clearTokens().disabled).toBe(true)
    expect(clearTokens().title).toBe('No detected tokens to clear')
    expect(clearCopied().disabled).toBe(true)
    expect(clearCopied().title).toBe('No copied token to clear')
  })

  it('enables each action only for what is there', async () => {
    Object.assign(fake.session, TOKENS)
    render(<ShortcutsCard />)

    await waitFor(() => expect(clearTokens().disabled).toBe(false))
    expect(clearCopied().disabled).toBe(true)
  })

  it('follows session storage while the page is open', async () => {
    render(<ShortcutsCard />)
    await screen.findAllByText('Not assigned')

    await act(() => fake.chrome.storage.session.set(PENDING))
    await waitFor(() => expect(clearCopied().disabled).toBe(false))

    await act(() => fake.chrome.storage.session.remove('clipboard:pending'))
    await waitFor(() => expect(clearCopied().disabled).toBe(true))
  })

  it('says on the page that the detected tokens were cleared, then hides it', async () => {
    Object.assign(fake.session, TOKENS)
    render(<ShortcutsCard />)
    await waitFor(() => expect(clearTokens().disabled).toBe(false))

    await userEvent.click(clearTokens())

    expect(await screen.findByText('Detected tokens cleared')).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('Detected tokens cleared')).toBeNull(), { timeout: 4000 })
  })

  it.each([
    [{ ok: true, outcome: 'cleared' }, 'Clipboard cleared'],
    [{ ok: true, outcome: 'unchanged' }, 'The clipboard content changed. JWT Radar did not clear it.'],
    [{ ok: true, outcome: 'none' }, 'Nothing to clear'],
    [{ ok: false }, 'Could not clear. Try again.'],
  ])('reports the copied token cleanup %j as "%s"', async (response, text) => {
    Object.assign(fake.session, PENDING)
    fake.spies.runtime.sendMessage.mockResolvedValue(response)
    render(<ShortcutsCard />)
    await waitFor(() => expect(clearCopied().disabled).toBe(false))

    await userEvent.click(clearCopied())

    expect(await screen.findByText(text)).toBeTruthy()
  })

  it('reports a failure when the background does not answer', async () => {
    Object.assign(fake.session, TOKENS)
    fake.spies.runtime.sendMessage.mockRejectedValue(new Error('Could not establish connection.'))
    render(<ShortcutsCard />)
    await waitFor(() => expect(clearTokens().disabled).toBe(false))

    await userEvent.click(clearTokens())

    expect(await screen.findByText('Could not clear. Try again.')).toBeTruthy()
  })

  it('has no button for Quick Copy or Open popup, which act on the Settings tab itself', () => {
    render(<ShortcutsCard />)

    expect(screen.queryByRole('button', { name: /Quick Copy now/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Open popup now/ })).toBeNull()
  })

  it('removes its storage listener when it closes', async () => {
    const { unmount } = render(<ShortcutsCard />)

    await waitFor(() => expect(fake.spies.storage.onChanged.listeners.size).toBe(1))
    unmount()

    await waitFor(() => expect(fake.spies.storage.onChanged.listeners.size).toBe(0))
  })
})
