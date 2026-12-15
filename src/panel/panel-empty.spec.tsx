// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'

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
    render(<PanelEmpty data={{ ...ALLOWED, authorized: false }} />)

    expect(screen.getByText('Enable JWT detection')).toBeTruthy()
  })

  it('asks for a reload on a page that was open before its site was allowed, like the popup', () => {
    render(<PanelEmpty data={{ ...ALLOWED, needsReload: true }} />)

    expect(screen.getByText('Reload required')).toBeTruthy()
    expect(screen.getByText('Reload this page to start monitoring requests.')).toBeTruthy()
  })

  it('waits without asking for a reload on a page read from the start', () => {
    render(<PanelEmpty data={ALLOWED} />)

    expect(screen.getByText('Waiting for JWT tokens')).toBeTruthy()
    expect(screen.queryByText('Reload required')).toBeNull()
  })

  it('says monitoring is paused before anything else on a paused site', () => {
    render(<PanelEmpty data={{ ...ALLOWED, paused: true, needsReload: true }} />)

    expect(screen.getByText('Monitoring paused')).toBeTruthy()
  })
})
