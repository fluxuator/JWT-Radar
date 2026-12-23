// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { LINKS } from '../lib/links'

import { SupportCard } from './support-card'

const REPORT_LINE = 'JWT Radar diagnostics'

vi.mock('./collect-diagnostics', () => ({
  collectDiagnostics: () =>
    Promise.resolve({
      extensionVersion: '1.0.3',
      manifestVersion: 3,
      browser: 'Chrome 131.0.6778.86',
      operatingSystem: 'macOS',
      architecture: null,
      serviceWorker: { uptimeMs: 60_000 },
      apis: {},
      clipboardRead: false,
      clipboardWrite: false,
      sites: {
        allowed: 1,
        active: 1,
        paused: 0,
      },
      prefs: null,
      errors: [],
    }),
}))

function stubClipboard(writeText: () => Promise<void>): void {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
}

const SUPPORT_EMAIL = LINKS.supportEmail

afterEach(() => {
  LINKS.supportEmail = SUPPORT_EMAIL
})

describe('SupportCard', () => {
  it('shows the explanation, the privacy notice and no report until asked', () => {
    render(<SupportCard />)

    expect(screen.getByText('Support & diagnostics')).toBeTruthy()
    expect(screen.getByText(/sends nothing automatically/)).toBeTruthy()
    expect(screen.queryByText(/JWT Radar copies exactly this text/)).toBeNull()
  })

  it('offers Copy diagnostics, Report an issue and Contact support in this order', () => {
    render(<SupportCard />)

    const actions = screen
      .getAllByText(/^(Copy diagnostics|Report an issue|Contact support)$/)
      .map((node) => node.textContent)
    const issue = screen.getByRole('link', { name: 'Report an issue' })

    expect(actions).toEqual(['Copy diagnostics', 'Report an issue', 'Contact support'])
    expect(issue.getAttribute('href')).toBe(LINKS.newIssue)
    expect(issue.getAttribute('target')).toBe('_blank')
    expect(issue.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('shows the full report first, and copies nothing until Copy report is clicked', async () => {
    const writeText = vi.fn(() => Promise.resolve())

    stubClipboard(writeText)
    render(<SupportCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy diagnostics' }))

    expect(await screen.findByText(/JWT Radar copies exactly this text/)).toBeTruthy()
    expect(screen.getByDisplayValue(new RegExp(REPORT_LINE))).toBeTruthy()
    expect(writeText).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Copy report' }))

    expect(writeText).toHaveBeenCalledTimes(1)
    expect((writeText.mock.calls[0] as unknown as string[])[0]).toContain(REPORT_LINE)
    expect(screen.getByText('Report copied')).toBeTruthy()
  })

  it('puts Cancel before Copy report, and shows the result in the same row as the buttons', async () => {
    stubClipboard(() => Promise.resolve())
    render(<SupportCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy diagnostics' }))

    // The page also has a hidden live region for announcements, so the row's own result is found by its class.
    const findResult = (): HTMLElement => {
      const result = screen.getAllByRole('status').find((element) => element.className === 'support-result')

      if (result === undefined) {
        throw new Error('The result is not in the action row')
      }

      return result
    }
    const names = screen.getAllByRole('button').map((button) => button.textContent)
    const before = findResult()

    expect(names).toEqual(['Copy diagnostics', 'Cancel', 'Copy report'])
    expect(before.textContent).toBe('')

    await userEvent.click(screen.getByRole('button', { name: 'Copy report' }))

    // The same element is filled in, so nothing in the row is added or moved.
    expect(findResult()).toBe(before)
    expect(within(before).getByText('Report copied')).toBeTruthy()
  })

  it('turns Cancel into Close after a successful copy, and Close hides the preview', async () => {
    stubClipboard(() => Promise.resolve())
    render(<SupportCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy diagnostics' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Copy report' }))

    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByDisplayValue(new RegExp(REPORT_LINE))).toBeNull()
  })

  it('says so, and keeps the preview, when the clipboard refuses the write', async () => {
    stubClipboard(() => Promise.reject(new Error('denied')))
    render(<SupportCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy diagnostics' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Copy report' }))

    expect(screen.getByText(/Could not copy the report\. Select/)).toBeTruthy()
    expect(screen.getByDisplayValue(new RegExp(REPORT_LINE))).toBeTruthy()
  })

  it('closes the preview on Cancel without copying', async () => {
    const writeText = vi.fn(() => Promise.resolve())

    stubClipboard(writeText)
    render(<SupportCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy diagnostics' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))

    expect(screen.queryByDisplayValue(new RegExp(REPORT_LINE))).toBeNull()
    expect(writeText).not.toHaveBeenCalled()
  })

  it('opens the email app with a fixed subject and no report attached', () => {
    render(<SupportCard />)

    const href = screen.getByRole('link', { name: 'Contact support' }).getAttribute('href') ?? ''

    expect(href).toBe(`mailto:${LINKS.supportEmail}?subject=JWT%20Radar%20-%20Support%20request`)
    expect(href).not.toContain('body=')
  })

  it('falls back to the contact page while no support address is set', () => {
    LINKS.supportEmail = null
    render(<SupportCard />)

    expect(screen.getByRole('link', { name: 'Contact support' }).getAttribute('href')).toBe(LINKS.contactPage)
  })
})
