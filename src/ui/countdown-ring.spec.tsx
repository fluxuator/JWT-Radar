// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'

import { CountdownRing } from './countdown-ring'

describe(CountdownRing, () => {
  it('shows the caption under the ring when one is given', () => {
    render(<CountdownRing remainingMs={51_000} totalMs={60_000} caption="Clipboard clears in" />)

    expect(screen.getByText('Clipboard clears in').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('img', { name: 'Clipboard cleanup scheduled in 51 seconds' })).toBeTruthy()
  })

  it('paints the ring from green at the start to red at the end, with no tooltip', () => {
    const { rerender } = render(<CountdownRing remainingMs={60_000} totalMs={60_000} />)
    const ring = screen.getByRole('img')

    expect(ring.style.color).toContain('--countdown-green')
    expect(ring.getAttribute('title')).toBeNull()

    rerender(<CountdownRing remainingMs={5_000} totalMs={60_000} />)
    expect(screen.getByRole('img').style.color).toContain('--countdown-red')
  })

  it('renders the ring alone when no caption is given', () => {
    render(<CountdownRing remainingMs={51_000} totalMs={60_000} />)

    expect(screen.queryByText('Clipboard clears in')).toBeNull()
    expect(screen.getByRole('img', { name: 'Clipboard cleanup scheduled in 51 seconds' })).toBeTruthy()
  })
})
