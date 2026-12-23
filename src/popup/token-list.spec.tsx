// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the radar is aria-hidden SVG with no role or name */
import { render, screen } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { TokenList } from './token-list'
import { TokenRowModel } from './view'

describe('TokenList', () => {
  const row = {
    item: {
      token: 'a.b.c',
      sources: ['header'],
      names: [],
      firstSeen: 1,
      lastSeen: 2,
    },
    fingerprint: 'abc123',
    title: 'Token abc123',
    secondary: 'Authorization header',
    keyName: undefined,
    short: 'abc123',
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
    feedback: null,
    onCopy: vi.fn(),
    onRemove: vi.fn(),
    paused: false,
    onTogglePause: vi.fn(),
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

  it('offers the same Pause scanning action as the waiting view', () => {
    render(<TokenList {...props} />)

    expect(screen.getByRole('button', { name: 'Pause scanning' })).toBeTruthy()
  })

  it('orders the list, the DevTools hint and the radar from top to bottom', () => {
    render(<TokenList {...props} />)

    const list = screen.getByRole('button', { name: 'Token abc123. Copy token' })
    const hint = screen.getByText('Detailed inspection in DevTools')
    const radar = screen.getByRole('button', { name: 'Pause scanning' })

    expect(list.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(hint.compareDocumentPosition(radar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  describe('clipboard feedback in the heading row', () => {
    const headingRow = () => screen.getByRole('heading', { name: /Detected tokens/ }).parentElement as HTMLElement

    it('shows a green check and "Copied to clipboard" at the end of the heading row', () => {
      render(<TokenList {...props} feedback={{ kind: 'copied', id: 1 }} />)

      const status = screen.getByRole('status')

      expect(status.textContent).toBe('Copied to clipboard')
      expect(headingRow().contains(status)).toBe(true)
      expect(status.querySelector('svg')).not.toBeNull()
    })

    it('shows "Clipboard cleared" after a cleanup', () => {
      render(<TokenList {...props} feedback={{ kind: 'cleared', id: 2 }} />)

      expect(screen.getByRole('status').textContent).toBe('Clipboard cleared')
    })

    it('shows the failure and never the success text when the write failed', () => {
      render(<TokenList {...props} feedback={{ kind: 'failed', id: 3 }} />)

      expect(screen.getByRole('status').textContent).toBe('Could not copy. Try again.')
    })

    it('keeps an empty live region when there is nothing to say, so the row keeps its height', () => {
      render(<TokenList {...props} />)

      expect(screen.getByRole('status').textContent).toBe('')
      expect(headingRow().contains(screen.getByRole('status'))).toBe(true)
    })

    it('keeps no band between the list and the DevTools block', () => {
      const { container } = render(<TokenList {...props} feedback={{ kind: 'copied', id: 1 }} />)

      expect(container.querySelector('.copy-status, .list-footnote')).toBeNull()
      expect(container.querySelector('.token-list-frame')?.nextElementSibling?.className).toBe('devtools-info')
    })
  })

  it('pins the expired tokens toggle outside the scrolling list, so it is reachable without scrolling', () => {
    render(
      <TokenList
        {...props}
        expiredToggle={{
          count: 2,
          expanded: false,
          onToggle: vi.fn(),
        }}
      />
    )

    const toggle = screen.getByRole('button', { name: 'Show 2 expired tokens' })
    const list = screen.getByRole('button', { name: 'Token abc123. Copy token' }).closest('.token-list')

    expect(list).not.toBeNull()
    expect(list?.contains(toggle)).toBe(false)
  })

  describe('while monitoring is paused', () => {
    const radarOf = (container: Element) => container.querySelector<HTMLElement>('.token-radar')

    it('keeps the list, its heading and the counter, and stops only the radar', () => {
      const { container } = render(<TokenList {...props} paused />)

      expect(screen.getByRole('heading', { name: /Detected tokens/ })).toBeTruthy()
      expect(screen.getByLabelText('1 tokens')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Token abc123. Copy token' })).toBeTruthy()
      expect(screen.getByText('Detailed inspection in DevTools')).toBeTruthy()
      expect(radarOf(container)?.getAttribute('data-animated')).toBe('false')
    })

    it('keeps one radar marker per token', () => {
      const second = {
        ...row,
        fingerprint: 'def456',
        title: 'Token def456',
      }
      const { container } = render(<TokenList {...props} rows={[row, second]} paused />)

      expect(container.querySelectorAll('.token-radar-marker')).toHaveLength(2)
    })

    it('offers Resume scanning instead of Pause scanning', async () => {
      const onTogglePause = vi.fn()

      render(<TokenList {...props} paused onTogglePause={onTogglePause} />)
      expect(screen.queryByRole('button', { name: 'Pause scanning' })).toBeNull()

      await userEvent.click(screen.getByRole('button', { name: 'Resume scanning' }))
      expect(onTogglePause).toHaveBeenCalledTimes(1)
    })

    it('keeps Copy and Remove working', async () => {
      const onCopy = vi.fn()
      const onRemove = vi.fn()

      render(<TokenList {...props} paused onCopy={onCopy} onRemove={onRemove} />)
      await userEvent.click(screen.getByRole('button', { name: 'Token abc123. Copy token' }))
      await userEvent.click(screen.getByRole('button', { name: 'Remove detected token Token abc123' }))

      expect(onCopy).toHaveBeenCalledExactlyOnceWith(row)
      expect(onRemove).toHaveBeenCalledExactlyOnceWith(row)
    })

    it('does not disable, hide or dim the list', () => {
      const { container } = render(<TokenList {...props} paused />)
      const list = container.querySelector('.token-list')

      expect(list?.closest('[inert], [aria-hidden="true"], [aria-disabled="true"]')).toBeNull()
      expect(list?.getAttribute('style')).toBeNull()
      expect(screen.getByRole('button', { name: 'Token abc123. Copy token' }).hasAttribute('disabled')).toBe(false)
    })

    it('updates the same elements in place when monitoring pauses and resumes', () => {
      const { container, rerender } = render(<TokenList {...props} />)
      const parts = [
        '.section-title',
        '.token-list-frame',
        '.token-row',
        '.list-footnote',
        '.token-radar',
        '[data-pw=popup-state-action]',
      ]
      const before = parts.map((selector) => container.querySelector(selector))

      for (const paused of [true, false, true]) {
        rerender(<TokenList {...props} paused={paused} />)
        expect(parts.map((selector) => container.querySelector(selector))).toEqual(before)
        parts.forEach((selector, index) => expect(container.querySelector(selector)).toBe(before[index]))
        expect(container.querySelector<HTMLElement>('.token-radar')?.getAttribute('data-animated')).toBe(
          paused ? 'false' : 'true'
        )
      }
    })
  })
})
