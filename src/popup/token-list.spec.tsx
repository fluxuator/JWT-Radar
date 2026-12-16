// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { TokenList } from './token-list'
import { TokenRowModel } from './view'

describe('TokenList', () => {
  const row = {
    item: { token: 'a.b.c', sources: ['header'], firstSeen: 1, lastSeen: 2 },
    fingerprint: 'abc123',
    title: 'Token abc123',
    secondary: 'Authorization header',
    expiry: { status: 'normal', text: 'Expires in 1 h', short: '1 h', detail: 'Expires in 1 h (2026-12-13 13:00)' },
  } as unknown as TokenRowModel

  const props = {
    rows: [row],
    flashes: {},
    pending: undefined,
    nowMs: 0,
    clipboardTimeoutMs: 60_000,
    notice: null,
    onCopy: vi.fn(),
    onPause: vi.fn(),
    onRemove: vi.fn(),
  }

  it('removes a token from its own button, and that click does not copy it', async () => {
    const onCopy = vi.fn()
    const onRemove = vi.fn()

    render(<TokenList {...props} onCopy={onCopy} onRemove={onRemove} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remove token' }))

    expect(onRemove).toHaveBeenCalledWith(row)
    expect(onCopy).not.toHaveBeenCalled()
  })

  it('copies a token on a mouse click and leaves no keyboard focus behind', async () => {
    const onCopy = vi.fn()

    render(<TokenList {...props} onCopy={onCopy} />)
    await userEvent.click(screen.getByRole('button', { name: /Token abc123/ }))
    await userEvent.keyboard('{Enter}')

    // The click copied once. Enter does nothing more, because the card no longer holds focus.
    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(onCopy).toHaveBeenCalledWith(row)
  })

  it('copies a token with Enter and keeps the focus on the card for the next key press', async () => {
    const onCopy = vi.fn()

    render(<TokenList {...props} onCopy={onCopy} />)
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{Enter}')

    expect(onCopy).toHaveBeenCalledTimes(2)
  })

  it('offers the same Pause monitoring action as the waiting view', () => {
    render(<TokenList {...props} />)

    expect(screen.getByRole('button', { name: 'Pause monitoring' })).toBeTruthy()
  })
})
