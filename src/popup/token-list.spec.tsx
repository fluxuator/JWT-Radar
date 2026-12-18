// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { TokenList } from './token-list'
import { TokenRowModel } from './view'

describe('TokenList', () => {
  const row = {
    item: { token: 'a.b.c', sources: ['header'], names: [], firstSeen: 1, lastSeen: 2 },
    fingerprint: 'abc123',
    title: 'Token abc123',
    secondary: 'Authorization header',
    identifier: 'abc123',
    fingerprintHint: undefined,
    expiry: {
      status: 'normal',
      text: 'Expires in 1 h',
      short: 'Expires in 1 h',
      detail: 'Expires in 1 h (2026-12-13 13:00)',
    },
  } as unknown as TokenRowModel

  const props = {
    rows: [row],
    flashes: {},
    pending: undefined,
    nowMs: 0,
    clipboardTimeoutMs: 60_000,
    notice: null,
    onCopy: vi.fn(),
    onRemove: vi.fn(),
    onPause: vi.fn(),
  }

  it('copies a token from its Copy button', async () => {
    const onCopy = vi.fn()

    render(<TokenList {...props} onCopy={onCopy} />)
    await userEvent.click(screen.getByRole('button', { name: 'Token abc123. Copy token' }))

    expect(onCopy).toHaveBeenCalledExactlyOnceWith(row)
  })

  it('removes a token from its Remove button, and says it is a detected token', async () => {
    const onRemove = vi.fn()

    render(<TokenList {...props} onRemove={onRemove} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remove detected token Token abc123' }))

    expect(onRemove).toHaveBeenCalledWith(row)
    expect(screen.getByRole('button', { name: /Remove detected token/ }).title).toBe('Remove detected token')
  })

  it('reaches Copy first and Remove second with the Tab key, and Enter runs the focused one', async () => {
    const onCopy = vi.fn()
    const onRemove = vi.fn()

    render(<TokenList {...props} onCopy={onCopy} onRemove={onRemove} />)
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')

    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(onRemove).not.toHaveBeenCalled()

    await userEvent.tab()
    await userEvent.keyboard('{Enter}')

    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onCopy).toHaveBeenCalledTimes(1)
  })

  it('shows the heading with the count of the rows it was given', () => {
    render(<TokenList {...props} />)

    expect(screen.getByText('Detected tokens')).toBeTruthy()
    expect(screen.getByLabelText('1 tokens')).toBeTruthy()
  })

  it('offers the same Pause monitoring action as the waiting view', () => {
    render(<TokenList {...props} />)

    expect(screen.getByRole('button', { name: 'Pause monitoring' })).toBeTruthy()
  })

  it('orders the list, the DevTools hint and the radar from top to bottom', () => {
    render(<TokenList {...props} />)

    const list = screen.getByRole('button', { name: 'Token abc123. Copy token' })
    const hint = screen.getByText('Inspect tokens in DevTools')
    const radar = screen.getByRole('button', { name: 'Pause monitoring' })

    expect(list.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(hint.compareDocumentPosition(radar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('pins the expired tokens toggle outside the scrolling list, so it is reachable without scrolling', () => {
    render(<TokenList {...props} expiredToggle={{ count: 2, expanded: false, onToggle: vi.fn() }} />)

    const toggle = screen.getByRole('button', { name: 'Show 2 expired tokens' })
    // eslint-disable-next-line testing-library/no-node-access -- the scrolling container has no role to query by
    const list = screen.getByRole('button', { name: 'Token abc123. Copy token' }).closest('.token-list')

    expect(list).not.toBeNull()
    expect(list?.contains(toggle)).toBe(false)
  })
})
