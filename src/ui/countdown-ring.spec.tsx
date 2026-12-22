// @vitest-environment jsdom
import { render, screen } from '@testing-library/preact'

import { CountdownRing } from './countdown-ring'

const DESCRIPTION = 'Time until the copied token is cleared from the clipboard'

describe(CountdownRing, () => {
  it('uses the description as the tooltip and accessible name of the ring', () => {
    render(<CountdownRing remainingMs={51_000} totalMs={60_000} description={DESCRIPTION} />)

    expect(screen.getByRole('img', { name: DESCRIPTION }).title).toBe(DESCRIPTION)
  })

  it('goes from green to amber to red as the time runs out, without a description', () => {
    const { rerender } = render(<CountdownRing remainingMs={48_000} totalMs={60_000} />)

    expect(screen.getByRole('img').className).toBe('countdown countdown-safe')
    expect(screen.getByRole('img').title).toBe('')

    rerender(<CountdownRing remainingMs={25_000} totalMs={60_000} />)
    expect(screen.getByRole('img').className).toBe('countdown countdown-warning')

    rerender(<CountdownRing remainingMs={8_000} totalMs={60_000} />)
    expect(screen.getByRole('img').className).toBe('countdown countdown-critical')
  })

  it('renders the ring alone, named by the time left, when no caption or description is given', () => {
    render(<CountdownRing remainingMs={51_000} totalMs={60_000} />)

    expect(screen.queryByText('Auto-clear')).toBeNull()
    expect(screen.getByRole('img', { name: 'Clipboard cleanup scheduled in 51 seconds' })).toBeTruthy()
  })
})
