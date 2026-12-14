// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'

import { CopyStatus, InspectHint } from './footnotes'

describe('CopyStatus', () => {
  it('keeps an empty live region when nothing was copied, so the layout does not move', () => {
    render(<CopyStatus notice={null} />)

    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('announces a successful copy', () => {
    render(<CopyStatus notice={{ ok: true, id: 1 }} />)

    expect(screen.getByRole('status').textContent).toBe('Copied to clipboard')
  })

  it('shows the failure and never the success text when the write failed', () => {
    render(<CopyStatus notice={{ ok: false, id: 2 }} />)

    expect(screen.getByRole('status').textContent).toBe('Could not copy the token. Try again.')
  })
})

describe('InspectHint', () => {
  it('shows the macOS shortcut', () => {
    render(<InspectHint platform="mac" />)

    expect(screen.getByText('Inspect tokens in DevTools')).toBeTruthy()
    expect(screen.getByText('Press ⌥⌘I and select the JWT Radar tab.')).toBeTruthy()
  })

  it('shows the Ctrl shortcut on other platforms', () => {
    render(<InspectHint platform="other" />)

    expect(screen.getByText('Press Ctrl+Shift+I and select the JWT Radar tab.')).toBeTruthy()
  })

  it('is plain text, not a link or a button', () => {
    render(<InspectHint platform="other" />)

    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
