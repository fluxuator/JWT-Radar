// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the keycap and icons have no role */
import { render, screen } from '@testing-library/preact'

import { ClipboardFeedbackLine, DEVTOOLS_TOOLTIP, DevToolsInfo, devToolsShortcut } from './footnotes'

describe(ClipboardFeedbackLine, () => {
  it('keeps an empty live region when nothing happened, so the layout does not move', () => {
    render(<ClipboardFeedbackLine feedback={null} />)

    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('announces a successful copy', () => {
    render(<ClipboardFeedbackLine feedback={{ kind: 'copied', id: 1 }} />)

    expect(screen.getByRole('status').textContent).toBe('Copied to clipboard')
  })

  it('announces a successful clipboard cleanup', () => {
    render(<ClipboardFeedbackLine feedback={{ kind: 'cleared', id: 2 }} />)

    expect(screen.getByRole('status').textContent).toBe('Clipboard cleared')
  })

  it('uses the check-circle icon for both successes and the alert icon for the failure', () => {
    const { container, rerender } = render(<ClipboardFeedbackLine feedback={{ kind: 'copied', id: 1 }} />)

    // The check-circle is a circle and a check, the alert icon is a circle and two lines.
    expect(container.querySelectorAll('circle, polyline')).toHaveLength(2)
    expect(container.querySelector('polyline')).not.toBeNull()

    rerender(<ClipboardFeedbackLine feedback={{ kind: 'failed', id: 3 }} />)

    expect(container.querySelector('polyline')).toBeNull()
  })

  it('shows the failure and never the success text when the write failed', () => {
    render(<ClipboardFeedbackLine feedback={{ kind: 'failed', id: 4 }} />)

    expect(screen.getByRole('status').textContent).toBe('Could not copy. Try again.')
  })
})

describe(DevToolsInfo, () => {
  it('shows the icon, the text and the macOS shortcut in this order, on one line', () => {
    const { container } = render(<DevToolsInfo platform="mac" />)
    const parts = [...(container.querySelector('.devtools-info')?.children ?? [])].map((part) =>
      part.getAttribute('class')
    )

    expect(screen.getByText('Detailed inspection in DevTools')).toBeTruthy()
    expect(container.querySelector('.devtools-keycap')?.textContent).toBe('⌥⌘I')
    expect(parts.slice(0, 3)).toEqual([
      expect.stringContaining('devtools-info-icon'),
      'devtools-info-text',
      'devtools-keycap',
    ])
  })

  it('shows the Ctrl shortcut on other platforms', () => {
    const { container } = render(<DevToolsInfo platform="other" />)

    expect(container.querySelector('.devtools-keycap')?.textContent).toBe('Ctrl+Shift+I')
  })

  it('gives the extra step as a tooltip and to screen readers, with the shortcut spoken in words', () => {
    const { container } = render(<DevToolsInfo platform="mac" />)

    expect(container.querySelector('.devtools-info')?.getAttribute('title')).toBe(DEVTOOLS_TOOLTIP)
    expect(DEVTOOLS_TOOLTIP).toBe('Open DevTools and select the JWT Radar panel.')
    expect(container.querySelector('.sr-only')?.textContent).toBe(`Option Command I. ${DEVTOOLS_TOOLTIP}`)
    expect(container.querySelector('.devtools-keycap')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('is plain information, not a link or a button', () => {
    render(<DevToolsInfo platform="other" />)

    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})

describe(devToolsShortcut, () => {
  it("uses Chrome's own DevTools shortcut for each platform", () => {
    expect(devToolsShortcut('mac')).toEqual({ label: '⌥⌘I', spoken: 'Option Command I' })
    expect(devToolsShortcut('other')).toEqual({ label: 'Ctrl+Shift+I', spoken: 'Control Shift I' })
  })
})
