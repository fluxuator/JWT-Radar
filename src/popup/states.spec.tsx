// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the radar is aria-hidden SVG with no role or name */
import { render, screen, within } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { ClipboardTip, DisabledView, IdleView, UnsupportedView, WaitingView } from './states'

describe('IdleView', () => {
  it('says the page is watched, offers Pause scanning and no reload', async () => {
    const onTogglePause = vi.fn()

    render(<IdleView onTogglePause={onTogglePause} onManageRelatedHosts={vi.fn()} />)

    expect(screen.getByText('Waiting for JWT tokens')).toBeTruthy()
    expect(screen.getByText('Tokens appear here when JWT Radar detects them.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Reload page' })).toBeNull()
    expect(screen.queryByText('Reload required')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Waiting for JWT tokens: Pause scanning' }))
    expect(onTogglePause).toHaveBeenCalledTimes(1)
  })

  it('explains cleared tokens and suggests a reload, without a reload button', () => {
    render(<IdleView cleared onTogglePause={vi.fn()} onManageRelatedHosts={vi.fn()} />)

    expect(
      screen.getByText('You cleared the tokens. If the website sends tokens only when it loads, reload the page.')
    ).toBeTruthy()
    expect(screen.queryByText('Tokens appear here when JWT Radar detects them.')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reload page' })).toBeNull()
  })

  it('keeps the related hosts help and Settings link under the Missing tokens heading', async () => {
    const onManageRelatedHosts = vi.fn()

    render(<IdleView onTogglePause={vi.fn()} onManageRelatedHosts={onManageRelatedHosts} />)
    expect(screen.getByText('Missing tokens?')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Manage related hosts' }))

    expect(onManageRelatedHosts).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'How to find related hosts' })).toBeTruthy()
  })
})

describe('WaitingView', () => {
  it('offers Reload page and no Pause, Disable or "later" action', () => {
    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={vi.fn()} />)

    expect(screen.getByText('Reload the page to start detecting tokens.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /later/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /pause/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /disable monitoring/i })).toBeNull()
  })

  it('shows the two setup steps, with the website already allowed and the reload as the current step', () => {
    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={vi.fn()} />)

    const progress = screen.getByRole('list', { name: 'Setup progress' })

    expect(within(progress).getByText('Website allowed')).toBeTruthy()
    expect(within(progress).getByText('Reload page')).toBeTruthy()
    expect(within(progress).getByText('2')).toBeTruthy()
  })

  it('says that tokens may go to another domain, as text', () => {
    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={vi.fn()} />)

    expect(screen.getByText('No tokens after reloading?')).toBeTruthy()
    expect(screen.getByText('Your application may send authenticated requests to another domain.')).toBeTruthy()
  })

  it('opens the related hosts settings from Manage related hosts', async () => {
    const onManageRelatedHosts = vi.fn()

    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={onManageRelatedHosts} />)
    await userEvent.click(screen.getByRole('button', { name: 'Manage related hosts' }))

    expect(onManageRelatedHosts).toHaveBeenCalledTimes(1)
  })

  it('shows four DevTools steps and the Fetch/XHR caveat from How to find related hosts', async () => {
    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'How to find related hosts' }))

    const dialog = screen.getByRole('dialog', { name: 'How to find related hosts' })

    expect(within(within(dialog).getByRole('list')).getAllByRole('listitem')).toHaveLength(4)
    expect(within(dialog).getByText('Authorization: Bearer')).toBeTruthy()
    expect(within(dialog).getByText(/Fetch\/XHR does not cover every authenticated request/)).toBeTruthy()
  })

  it('opens the related hosts settings from the button at the bottom of the popover', async () => {
    const onManageRelatedHosts = vi.fn()

    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={onManageRelatedHosts} />)
    await userEvent.click(screen.getByRole('button', { name: 'How to find related hosts' }))
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'How to find related hosts' })).getByRole('button', {
        name: 'Manage related hosts',
      })
    )

    expect(onManageRelatedHosts).toHaveBeenCalledTimes(1)
  })

  it('calls onReload when Reload page is clicked', async () => {
    const onReload = vi.fn()

    render(<WaitingView onReload={onReload} onManageRelatedHosts={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }))

    expect(onReload).toHaveBeenCalledTimes(1)
  })

  it('has the radar-less state circle as information only, so Reload page is the one reload control', () => {
    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={vi.fn()} />)

    expect(screen.getAllByRole('button', { name: 'Reload page' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Almost ready/ })).toBeNull()
  })

  it('puts the website row below the Allow actions too, directly above the footer', () => {
    render(
      <DisabledView
        onEnable={vi.fn()}
        onManageWebsites={vi.fn()}
        siteBar={<div data-testid="site-bar">example.com</div>}
      />
    )

    const bar = screen.getByTestId('site-bar')
    const allow = screen.getByRole('button', { name: 'Allow this website' })

    expect(bar.previousElementSibling).toBe(allow.closest('[data-pw=popup-actions]'))
    expect(bar.nextElementSibling ?? null).toBeNull()
  })

  it('puts the action area first and the website row last, directly above the footer', () => {
    render(
      <WaitingView
        onReload={vi.fn()}
        onManageRelatedHosts={vi.fn()}
        siteBar={<div data-testid="site-bar">example.com</div>}
      />
    )

    const bar = screen.getByTestId('site-bar')
    const action = screen.getByRole('button', { name: 'Reload page' })

    expect(action.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(bar.previousElementSibling).toBe(action.closest('[data-pw=popup-actions]'))
    expect(bar.nextElementSibling ?? null).toBeNull()
  })

  it('puts the setup progress above the description and the description above the reload action', () => {
    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={vi.fn()} />)

    const progress = screen.getByRole('list', { name: 'Setup progress' })
    const action = screen.getByRole('button', { name: 'Reload page' })
    const description = screen.getByText('Reload the page to start detecting tokens.')

    expect(progress.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(description.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('IdleView while paused', () => {
  const idle = (paused: boolean, cleared = false, onTogglePause = vi.fn()) => (
    <IdleView paused={paused} cleared={cleared} onTogglePause={onTogglePause} onManageRelatedHosts={vi.fn()} />
  )

  it('stops the radar, says it is paused and offers Resume scanning', async () => {
    const onTogglePause = vi.fn()
    const { container } = render(idle(true, false, onTogglePause))

    expect(container.querySelector('.token-radar')?.getAttribute('data-animated')).toBe('false')
    expect(screen.getByText('Scanning off')).toBeTruthy()
    expect(screen.getByText('Resume scanning to detect new tokens on this website.')).toBeTruthy()
    expect(screen.queryByText('Waiting for JWT tokens')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Scanning off: Resume scanning' }))
    expect(onTogglePause).toHaveBeenCalledTimes(1)
  })

  it('keeps the related hosts hint, so the layout below the radar does not change', () => {
    render(idle(true))

    expect(screen.getByText('Missing tokens?')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Manage related hosts' })).toBeTruthy()
  })

  it('updates the same elements in place when monitoring pauses and resumes', () => {
    const { container, rerender } = render(idle(false))
    const view = container.querySelector('[data-testid="empty-state"]')
    const radar = container.querySelector('.token-radar')
    const button = container.querySelector('[data-pw=popup-state-action]')
    const hint = container.querySelector('.empty-hint')

    for (const paused of [true, false, true]) {
      rerender(idle(paused))

      expect(container.querySelector('[data-testid="empty-state"]')).toBe(view)
      expect(container.querySelector('.token-radar')).toBe(radar)
      expect(container.querySelector('[data-pw=popup-state-action]')).toBe(button)
      expect(container.querySelector('.empty-hint')).toBe(hint)
      expect(radar?.getAttribute('data-animated')).toBe(paused ? 'false' : 'true')
    }
  })
})

describe('DisabledView', () => {
  it('explains why the permission is needed and offers Enable plus Manage allowed websites', () => {
    render(<DisabledView onEnable={vi.fn()} onManageWebsites={vi.fn()} />)

    expect(
      screen.getByText('JWT Radar detects tokens only on websites you allow. All processing stays in your browser.')
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Allow this website' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Manage allowed websites' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /pause/i })).toBeNull()
  })

  it('puts both actions in the shared bottom action area, below the description', () => {
    render(<DisabledView onEnable={vi.fn()} onManageWebsites={vi.fn()} />)

    const enable = screen.getByRole('button', { name: 'Allow this website' })
    const manage = screen.getByRole('button', { name: 'Manage allowed websites' })
    const description = screen.getByText(/detects tokens only on websites you allow/)

    expect(enable.closest('[data-pw=popup-actions]')).toBe(manage.closest('[data-pw=popup-actions]'))
    expect(description.compareDocumentPosition(enable) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(enable.compareDocumentPosition(manage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('opens the allowed websites from Manage allowed websites', async () => {
    const onManageWebsites = vi.fn()

    render(<DisabledView onEnable={vi.fn()} onManageWebsites={onManageWebsites} />)
    await userEvent.click(screen.getByRole('button', { name: 'Manage allowed websites' }))

    expect(onManageWebsites).toHaveBeenCalledTimes(1)
  })

  it('shows the same two steps with the first one current and the reload still waiting', () => {
    render(<DisabledView onEnable={vi.fn()} onManageWebsites={vi.fn()} />)

    const progress = screen.getByRole('list', { name: 'Setup progress' })

    expect(within(progress).getByText('Allow website')).toBeTruthy()
    expect(within(progress).getByText('Reload page')).toBeTruthy()
    expect(within(progress).getByText('1')).toBeTruthy()
    expect(within(progress).getByText('2')).toBeTruthy()
  })

  it('calls onEnable from the Allow this website button', async () => {
    const onEnable = vi.fn()

    render(<DisabledView onEnable={onEnable} onManageWebsites={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Allow this website' }))

    expect(onEnable).toHaveBeenCalledTimes(1)
  })
})

describe('UnsupportedView', () => {
  it('has no monitoring actions and no setup steps', () => {
    render(<UnsupportedView />)

    expect(screen.getByText('Unsupported page')).toBeTruthy()
    expect(screen.getByText('Open an HTTP or HTTPS website.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('list', { name: 'Setup progress' })).toBeNull()
  })
})

describe(ClipboardTip, () => {
  it('says what auto-clear does in one sentence and has no other control than the link', () => {
    render(<ClipboardTip onOpenSecurity={vi.fn()} />)

    expect(screen.getByText('Automatically clear copied tokens after a delay.')).toBeTruthy()
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('opens Settings on the auto-clear switch from the link', async () => {
    const onOpenSecurity = vi.fn()

    render(<ClipboardTip onOpenSecurity={onOpenSecurity} />)
    await userEvent.click(screen.getByRole('button', { name: 'Enable clipboard auto-clear' }))

    expect(onOpenSecurity).toHaveBeenCalledTimes(1)
  })
})
