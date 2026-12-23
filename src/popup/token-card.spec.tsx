// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the action area is checked by its state class */
import { render, screen } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { TimedCleanup } from '../lib/clipboard-cleanup'
import { TokenSource } from '../lib/token-store'

import { FINGERPRINT_TOOLTIP, TokenCard, TokenCardProps } from './token-card'
import { TokenRowModel } from './view'

const row = (overrides: Partial<TokenRowModel> = {}, sources: TokenSource[] = ['header']): TokenRowModel =>
  ({
    item: {
      token: 'a.b.c',
      sources,
      names: [],
      firstSeen: 1,
      lastSeen: 2,
    },
    fingerprint: 'bf47411c00000000',
    title: 'Token bf47411c',
    secondary: 'Authorization header',
    keyName: undefined,
    short: 'bf47411c',
    expiry: {
      status: 'normal',
      text: 'Expires in 2 days',
      short: 'Expires in 2 days',
      detail: 'Expires in 2 days (2026-12-15 12:00)',
      exact: 'Expires 2026-12-15 12:00:00 (Europe/Berlin, UTC+01:00)',
    },
    ...overrides,
  }) as TokenRowModel

const cleanup: TimedCleanup = {
  fingerprint: 'bf47411c00000000',
  deadlineMs: 45_000,
  tabId: 1,
}

function renderCard(props: Partial<TokenCardProps> = {}) {
  return render(
    <TokenCard
      row={row()}
      flash={undefined}
      cleanup={undefined}
      cleared={false}
      nowMs={0}
      totalMs={60_000}
      onCopy={vi.fn()}
      onRemove={vi.fn()}
      {...props}
    />
  )
}

describe(TokenCard, () => {
  it.each([
    ['header', 'Authorization header'],
    ['local-storage', 'Local storage'],
    ['session-storage', 'Session storage'],
    ['cookie', 'Cookies'],
  ] as const)('shows the %s source as a pill with its own name', (source, label) => {
    const { container } = renderCard({ row: row({}, [source]) })

    expect(screen.getByText(label).closest('.source-pill')?.className).toContain(`source-${source}`)
    expect(container.querySelector('.source-pill svg')).toBeTruthy()
  })

  it('shows the source first, then the identifier, then the expiry', () => {
    renderCard()

    const source = screen.getByText('Authorization header')
    const id = screen.getByText('bf47411c')
    const expiry = screen.getByText('Expires in 2 days', { selector: '[aria-hidden]' })

    expect(source.compareDocumentPosition(id) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(id.compareDocumentPosition(expiry) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('gives the expiry a tooltip with the exact date, time and time zone', () => {
    const { container } = renderCard()

    expect(container.querySelector('.expiry')?.getAttribute('title')).toBe(
      'Expires 2026-12-15 12:00:00 (Europe/Berlin, UTC+01:00)'
    )
  })

  it('keeps the expired status and its words', () => {
    const expired = {
      status: 'expired',
      text: 'Expired 3 min ago',
      short: 'Expired',
      detail: 'Expired 3 min ago (2026-12-13 11:57)',
      exact: 'Expired 2026-12-13 11:57:00 (UTC, UTC+00:00)',
    } as const
    const { container } = renderCard({ row: row({ expiry: expired }) })

    expect(container.querySelector('.expiry.status-expired')).toBeTruthy()
    expect(screen.getByText('Expired', { selector: '[aria-hidden]' })).toBeTruthy()
  })

  it('shows a key name with a Tag icon, and no fingerprint beside it unless the name is shared', () => {
    const { container, unmount } = renderCard({ row: row({ keyName: 'auth.token' }) })

    expect(screen.getByText('auth.token')).toBeTruthy()
    expect(screen.queryByText('bf47411c')).toBeNull()
    expect(container.querySelector('.token-id .token-line-icon')).toBeTruthy()
    expect(container.querySelector('.token-id-fingerprint')).toBeNull()
    expect(container.querySelector('.token-id')?.getAttribute('title')).toBe('auth.token')
    expect(container.textContent).not.toContain('a.b.c')

    unmount()

    const { container: sharedCard } = renderCard({ row: row({ keyName: 'auth.token' }), ambiguous: true })

    expect(screen.getByText('bf47411c').className).toBe('token-id-hint')
    expect(sharedCard.querySelector('.token-id')?.getAttribute('title')).toBe('auth.token (bf47411c)')
  })

  it('shows the short fingerprint with a Fingerprint icon when there is no name, and explains it in a tooltip', () => {
    const { container } = renderCard()
    const id = container.querySelector('.token-id-fingerprint')

    expect(id?.textContent).toBe('bf47411c')
    expect(id?.getAttribute('title')).toBe(FINGERPRINT_TOOLTIP)
    expect(FINGERPRINT_TOOLTIP).toContain('SHA-256')
    expect(FINGERPRINT_TOOLTIP).not.toContain('unique')
    // No "Authorization header" or "Fingerprint" words on the second row: the icon and the tooltip say it.
    expect(id?.textContent).not.toMatch(/Authorization|Bearer|Fingerprint/)
  })

  it('has exactly three single-line rows, each with its own icon: source, identifier and expiry', () => {
    const { container } = renderCard()
    const rows = container.querySelectorAll('.token-main > *')

    expect(rows).toHaveLength(3)
    for (const line of rows) {
      expect(line.querySelectorAll('svg')).toHaveLength(1)
    }
  })

  it('has two circular actions of the same kind and no countdown by default', () => {
    const { container } = renderCard()

    expect(screen.getByRole('button', { name: 'Token bf47411c. Copy token' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Remove detected token/ })).toBeTruthy()
    expect(container.querySelector('.token-actions.is-expanded')).toBeNull()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('swaps the copy icon for a check after a copy, and for an alert when it failed', () => {
    const { container, rerender } = renderCard({ flash: 'copied' })

    expect(container.querySelector('.token-copy-idle .status-privacy')).toBeTruthy()

    rerender(
      <TokenCard
        row={row()}
        flash="failed"
        cleanup={undefined}
        cleared={false}
        nowMs={0}
        totalMs={60_000}
        onCopy={vi.fn()}
        onRemove={vi.fn()}
      />
    )

    expect(container.querySelector('.token-copy-idle .status-danger')).toBeTruthy()
  })

  it('expands into one countdown pill with Clear in and the ring, and covers the Remove button', () => {
    const { container } = renderCard({ cleanup })

    expect(container.querySelector('.token-actions.is-expanded')).toBeTruthy()
    expect(screen.getByText('Clear in')).toBeTruthy()
    expect(screen.getByRole('img', { name: /cleared from the clipboard/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Remove detected token/, hidden: true }).hasAttribute('inert')).toBe(true)
  })

  it('shows Clipboard cleared in the same area, only when told the clipboard was really cleared', () => {
    const { container, rerender } = renderCard({ cleared: true })

    expect(screen.getByText('Clipboard cleared')).toBeTruthy()
    expect(container.querySelector('.token-actions.is-expanded')).toBeTruthy()

    rerender(
      <TokenCard
        row={row()}
        flash={undefined}
        cleanup={undefined}
        cleared={false}
        nowMs={0}
        totalMs={60_000}
        onCopy={vi.fn()}
        onRemove={vi.fn()}
      />
    )

    expect(screen.queryByText('Clipboard cleared')).toBeNull()
    expect(container.querySelector('.token-actions.is-expanded')).toBeNull()
  })

  it('keeps Copy working during the countdown, and Remove only outside it', async () => {
    const onCopy = vi.fn()
    const onRemove = vi.fn()

    renderCard({
      cleanup,
      onCopy,
      onRemove,
    })
    await userEvent.click(screen.getByRole('button', { name: /Clipboard cleanup scheduled/ }))

    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(onRemove).not.toHaveBeenCalled()
  })

  it('puts Copy, a hidden divider and Remove in one action pill', () => {
    const { container } = renderCard()

    const pill = container.querySelector('.token-actions')

    expect(pill?.children).toHaveLength(3)
    expect(pill?.querySelector('.token-divider')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('button', { name: /^Token bf47411c/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove detected token Token bf47411c' })).toBeTruthy()
  })
})
