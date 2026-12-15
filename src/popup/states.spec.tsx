// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { DisabledView, PausedView, UnsupportedView, WaitingView } from './states'

describe('WaitingView', () => {
  it('offers Reload page and no Pause or Disable action', () => {
    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={vi.fn()} />)

    expect(screen.getByText('Reload required')).toBeTruthy()
    expect(screen.getByText('Reload this page to start monitoring requests.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy()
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

    expect(screen.getByText('Still no tokens?')).toBeTruthy()
    expect(screen.getByText('Your application may send authenticated requests to another domain.')).toBeTruthy()
  })

  it('opens the related hosts settings from Manage related hosts', async () => {
    const onManageRelatedHosts = vi.fn()

    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={onManageRelatedHosts} />)
    await userEvent.click(screen.getByRole('button', { name: 'Manage related hosts' }))

    expect(onManageRelatedHosts).toHaveBeenCalledTimes(1)
  })

  it('shows the DevTools steps to find a related host from How to find related hosts', async () => {
    render(<WaitingView onReload={vi.fn()} onManageRelatedHosts={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'How to find related hosts' }))

    const dialog = screen.getByRole('dialog', { name: 'How to find related hosts' })

    expect(within(dialog).getByText('Under Request Headers, look for Authorization: Bearer.')).toBeTruthy()
    expect(within(dialog).getByText(/Chrome.s host permission restrictions/)).toBeTruthy()
  })

  it('calls onReload when Reload page is clicked', async () => {
    const onReload = vi.fn()

    render(<WaitingView onReload={onReload} onManageRelatedHosts={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }))

    expect(onReload).toHaveBeenCalledTimes(1)
  })
})

describe('PausedView', () => {
  it('shows the paused copy and a Resume action', async () => {
    const onResume = vi.fn()

    render(<PausedView onResume={onResume} />)

    expect(screen.getByText('Monitoring paused')).toBeTruthy()
    expect(screen.getByText('Resume monitoring to detect new tokens on this website.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Resume monitoring' }))

    expect(onResume).toHaveBeenCalledTimes(1)
  })
})

describe('DisabledView', () => {
  it('asks for consent with the enable button and the manage link', () => {
    render(<DisabledView onEnable={vi.fn()} />)

    expect(screen.getByText('Enable JWT detection')).toBeTruthy()
    expect(
      screen.getByText('Allow JWT Radar to detect tokens on this website. All processing stays in your browser.')
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Enable for this site' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Manage allowed websites' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /pause/i })).toBeNull()
  })

  it('shows the same two steps with the first one current and the reload still waiting', () => {
    render(<DisabledView onEnable={vi.fn()} />)

    const progress = screen.getByRole('list', { name: 'Setup progress' })

    expect(within(progress).getByText('Allow website')).toBeTruthy()
    expect(within(progress).getByText('Reload page')).toBeTruthy()
    expect(within(progress).getByText('1')).toBeTruthy()
    expect(within(progress).getByText('2')).toBeTruthy()
  })

  it('calls onEnable from the Enable for this site button', async () => {
    const onEnable = vi.fn()

    render(<DisabledView onEnable={onEnable} />)
    await userEvent.click(screen.getByRole('button', { name: 'Enable for this site' }))

    expect(onEnable).toHaveBeenCalledTimes(1)
  })
})

describe('UnsupportedView', () => {
  it('has no monitoring actions', () => {
    render(<UnsupportedView />)

    expect(screen.getByText('No supported website')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
