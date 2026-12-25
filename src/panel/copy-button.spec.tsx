// @vitest-environment jsdom
import { copyText } from '@fluxuator/plugwright/ui'
import { act, render, screen } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { CopyButton } from './copy-button'

vi.mock('@fluxuator/plugwright/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  copyText: vi.fn(() => Promise.resolve(true)),
}))

const TOKEN = 'a.b.c'
const sendMessage = vi.fn(() => Promise.resolve())

beforeEach(() => {
  sendMessage.mockClear()
  globalThis.chrome = {
    runtime: { sendMessage },
    devtools: {
      inspectedWindow: {
        tabId: 7,
      },
    },
  } as unknown as typeof chrome
})

afterEach(() => {
  vi.useRealTimers()
})

describe(CopyButton, () => {
  it('shows Copied after a successful copy and returns to its label after the feedback window', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    render(<CopyButton label="Copy token" text={TOKEN} />)

    await userEvent.click(screen.getByRole('button', { name: 'Copy token' }))
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600)
    })
    expect(screen.getByRole('button', { name: 'Copy token' })).toBeTruthy()
  })

  it('sizes the label by every state, so the width never depends on the current one', () => {
    const { container } = render(<CopyButton label="Copy token" text={TOKEN} />)

    expect(container.innerHTML).toContain('stable-label-size')
    expect(container.innerHTML).toMatch(/stable-label-size"[^>]*>Copied</)
    expect(container.innerHTML).toMatch(/stable-label-size"[^>]*>Copy failed</)
  })

  it('reports the token to the background only after a successful copy', async () => {
    vi.mocked(copyText).mockResolvedValueOnce(false)
    render(<CopyButton label="Copy token" text={TOKEN} tokenForCleanup={TOKEN} />)

    await userEvent.click(screen.getByRole('button', { name: 'Copy token' }))
    expect(sendMessage).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Copy failed' })).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Copy failed' }))
    expect(sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'copied-token',
        token: TOKEN,
        tabId: 7,
        origin: 'detected',
      })
    )
  })

  it('drops its confirmation when the text changes, so it never moves to another token', async () => {
    const { rerender } = render(<CopyButton label="Copy token" text={TOKEN} />)

    await userEvent.click(screen.getByRole('button', { name: 'Copy token' }))
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()

    rerender(<CopyButton label="Copy token" text="d.e.f" />)

    expect(screen.getByRole('button', { name: 'Copy token' })).toBeTruthy()
  })
})

describe('CopyButton identity of a copy', () => {
  it('sends the origin and a fresh copy identity, and hands the identity to its view', async () => {
    const onCopied = vi.fn()

    render(<CopyButton label="Copy token" text={TOKEN} tokenForCleanup={TOKEN} origin="manual" onCopied={onCopied} />)

    await userEvent.click(screen.getByRole('button', { name: 'Copy token' }))

    const [sent] = sendMessage.mock.calls[0] as unknown as [{ copyId: string; origin: string }]

    expect(sent.origin).toBe('manual')
    expect(sent.copyId).toMatch(/^[0-9a-f-]{36}$/)
    expect(onCopied).toHaveBeenCalledWith(sent.copyId)
  })

  it('does not hand over an identity when the copy failed', async () => {
    const onCopied = vi.fn()

    vi.mocked(copyText).mockResolvedValueOnce(false)
    render(<CopyButton label="Copy token" text={TOKEN} tokenForCleanup={TOKEN} origin="manual" onCopied={onCopied} />)

    await userEvent.click(screen.getByRole('button', { name: 'Copy token' }))

    expect(onCopied).not.toHaveBeenCalled()
  })
})
