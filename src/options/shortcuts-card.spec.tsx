// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ShortcutsCard } from './shortcuts-card'

let sendMessage: ReturnType<typeof vi.fn>

beforeEach(() => {
  sendMessage = vi.fn(() => Promise.resolve({ ok: true }))
  vi.stubGlobal('chrome', {
    commands: { getAll: vi.fn(() => Promise.resolve([])) },
    runtime: { sendMessage },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(ShortcutsCard, () => {
  it('clears detected tokens from the card with the same message as the shortcut', async () => {
    render(<ShortcutsCard />)

    await userEvent.click(screen.getByRole('button', { name: 'Clear detected tokens now' }))

    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith({ type: 'clear-tokens' }))
  })

  it('clears the copied token from the card with its own message', async () => {
    render(<ShortcutsCard />)

    await userEvent.click(screen.getByRole('button', { name: 'Clear copied token now' }))

    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith({ type: 'clear-copied-token' }))
  })

  it('has no button for Quick Copy or Open popup, which act on the Settings tab itself', () => {
    render(<ShortcutsCard />)

    expect(screen.queryByRole('button', { name: /Quick Copy now/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Open popup now/ })).toBeNull()
  })
})
