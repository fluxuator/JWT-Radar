// @vitest-environment jsdom
import { render, screen } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { TabTokensResponse } from '../lib/messages'

import { PanelEmpty } from './panel-empty'

const ALLOWED: TabTokensResponse = {
  authorized: true,
  paused: false,
  origin: 'https://app.example.test',
  needsReload: false,
  unsupported: false,
  cleared: false,
  tokens: [],
}

describe(PanelEmpty, () => {
  it('uses the popup heading for a site that is not allowed', () => {
    render(<PanelEmpty onReload={vi.fn()} onOpenManual={vi.fn()} data={{ ...ALLOWED, authorized: false }} />)

    expect(screen.getByText('Enable JWT detection')).toBeTruthy()
  })

  it('asks for a reload on a page that was open before its site was allowed, like the popup', () => {
    render(<PanelEmpty onReload={vi.fn()} onOpenManual={vi.fn()} data={{ ...ALLOWED, needsReload: true }} />)

    expect(screen.getByText('Reload required')).toBeTruthy()
    expect(screen.getByText('Reload this page. Then JWT Radar can read its requests.')).toBeTruthy()
  })

  it('waits without asking for a reload on a page read from the start', () => {
    render(<PanelEmpty onReload={vi.fn()} onOpenManual={vi.fn()} data={ALLOWED} />)

    expect(screen.getByText('Waiting for JWT tokens')).toBeTruthy()
    expect(screen.queryByText('Reload required')).toBeNull()
  })

  it('says monitoring is paused before anything else on a paused site', () => {
    render(
      <PanelEmpty
        onReload={vi.fn()}
        onOpenManual={vi.fn()}
        data={{
          ...ALLOWED,
          paused: true,
          needsReload: true,
        }}
      />
    )

    expect(screen.getByText('Scanning off')).toBeTruthy()
  })

  it('offers Reload page on the waiting state, and only there', async () => {
    const onReload = vi.fn()

    render(<PanelEmpty data={ALLOWED} onReload={onReload} onOpenManual={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Reload page' }))

    expect(onReload).toHaveBeenCalledTimes(1)
    expect(screen.getByText('You can also perform an action that sends an authenticated request.')).toBeTruthy()
  })

  it.each([
    ['a site that is not allowed', { ...ALLOWED, authorized: false }],
    ['a paused site', { ...ALLOWED, paused: true }],
    ['a page that needs a reload', { ...ALLOWED, needsReload: true }],
  ])('keeps the reload action out of %s', (_name, data) => {
    render(<PanelEmpty data={data} onReload={vi.fn()} onOpenManual={vi.fn()} />)

    expect(screen.queryByRole('button', { name: 'Reload page' })).toBeNull()
  })

  it('says the page is unsupported and opens the manual decoder from its button', async () => {
    const onOpenManual = vi.fn()

    render(
      <PanelEmpty
        data={{
          ...ALLOWED,
          authorized: false,
          origin: null,
          unsupported: true,
        }}
        onReload={vi.fn()}
        onOpenManual={onOpenManual}
      />
    )
    await userEvent.click(screen.getByRole('button', { name: 'Open manual decoder' }))

    expect(screen.getByText('Unsupported page')).toBeTruthy()
    expect(screen.getByText(/only available on supported HTTP and HTTPS websites/)).toBeTruthy()
    expect(screen.queryByText('Enable JWT detection')).toBeNull()
    expect(onOpenManual).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['waiting', ALLOWED, 'Waiting for JWT tokens'],
    ['not allowed', { ...ALLOWED, authorized: false }, 'Enable JWT detection'],
    ['paused', { ...ALLOWED, paused: true }, 'Scanning off'],
    ['reload', { ...ALLOWED, needsReload: true }, 'Reload required'],
    [
      'unsupported',
      {
        ...ALLOWED,
        authorized: false,
        origin: null,
        unsupported: true,
      },
      'Unsupported page',
    ],
  ])('uses the shared panel layout for the %s state', (_name, data, title) => {
    render(<PanelEmpty data={data} onReload={vi.fn()} onOpenManual={vi.fn()} />)

    expect(screen.getByTestId('empty-state').classList.contains('is-panel')).toBe(true)
    expect(screen.getByText(title)).toBeTruthy()
  })

  it('describes the waiting state with the new wording', () => {
    render(<PanelEmpty data={ALLOWED} onReload={vi.fn()} onOpenManual={vi.fn()} />)

    expect(screen.getByText('Tokens will appear here as soon as they are detected.')).toBeTruthy()
  })
})
