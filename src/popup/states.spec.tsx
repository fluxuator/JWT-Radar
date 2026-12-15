// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ClipboardTip, DisabledView, PausedView, UnsupportedView, WaitingView } from './states'

describe('WaitingView', () => {
  it('offers only Reload page, with no Pause and no Disable action', () => {
    render(<WaitingView onReload={vi.fn()} />)

    expect(screen.getByText('Waiting for JWT tokens')).toBeTruthy()
    expect(screen.getByText('One more step left: reload this page so JWT Radar can read its requests.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /pause/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /disable monitoring/i })).toBeNull()
  })

  it('hints that a token sent to another website needs that website allowed, as text and not as a button', () => {
    render(<WaitingView onReload={vi.fn()} />)

    expect(
      screen.getByText('Does the token go to another website? Allow that website in Settings, then reload.')
    ).toBeTruthy()
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('calls onReload when Reload page is clicked', async () => {
    const onReload = vi.fn()

    render(<WaitingView onReload={onReload} />)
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

    expect(screen.getByText('Monitoring disabled')).toBeTruthy()
    expect(
      screen.getByText('Allow access to Authorization headers, page storage and cookies to detect JWTs.')
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Enable for this site' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Manage allowed websites' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /pause/i })).toBeNull()
  })
})

describe('UnsupportedView', () => {
  it('has no monitoring actions', () => {
    render(<UnsupportedView />)

    expect(screen.getByText('No supported website')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe(ClipboardTip, () => {
  it('points to the Auto-clear setting in Settings, as text only', () => {
    render(<ClipboardTip />)

    expect(screen.getByRole('status').textContent).toContain('Turn on Auto-clear clipboard in Settings, Security.')
    expect(screen.queryByRole('button')).toBeNull()
  })
})
