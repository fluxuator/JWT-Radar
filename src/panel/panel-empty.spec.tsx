// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { TabTokensResponse } from '../lib/messages'

import { PanelEmpty } from './panel-empty'

const ALLOWED: TabTokensResponse = {
  authorized: true,
  paused: false,
  origin: 'https://app.example.test',
  needsReload: false,
  cleared: false,
  tokens: [],
}

describe(PanelEmpty, () => {
  it('uses the popup heading for a site that is not allowed', () => {
    render(<PanelEmpty onReload={vi.fn()} data={{ ...ALLOWED, authorized: false }} />)

    expect(screen.getByText('Enable JWT detection')).toBeTruthy()
  })

  it('asks for a reload on a page that was open before its site was allowed, like the popup', () => {
    render(<PanelEmpty onReload={vi.fn()} data={{ ...ALLOWED, needsReload: true }} />)

    expect(screen.getByText('Reload required')).toBeTruthy()
    expect(screen.getByText('Reload this page to start monitoring requests.')).toBeTruthy()
  })

  it('waits without asking for a reload on a page read from the start', () => {
    render(<PanelEmpty onReload={vi.fn()} data={ALLOWED} />)

    expect(screen.getByText('Waiting for JWT tokens')).toBeTruthy()
    expect(screen.queryByText('Reload required')).toBeNull()
  })

  it('says monitoring is paused before anything else on a paused site', () => {
    render(<PanelEmpty onReload={vi.fn()} data={{ ...ALLOWED, paused: true, needsReload: true }} />)

    expect(screen.getByText('Monitoring paused')).toBeTruthy()
  })

  it('offers Reload page on the waiting state, and only there', async () => {
    const onReload = vi.fn()

    render(<PanelEmpty data={ALLOWED} onReload={onReload} />)
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }))

    expect(onReload).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Reload the page or perform an action that sends an authenticated request.')).toBeTruthy()
  })

  it.each([
    ['a site that is not allowed', { ...ALLOWED, authorized: false }],
    ['a paused site', { ...ALLOWED, paused: true }],
    ['a page that needs a reload', { ...ALLOWED, needsReload: true }],
  ])('keeps the reload action out of %s', (_name, data) => {
    render(<PanelEmpty data={data} onReload={vi.fn()} />)

    expect(screen.queryByRole('button', { name: 'Reload page' })).toBeNull()
  })
})
