// @vitest-environment jsdom
import { CountBadge } from '@fluxuator/plugwright/ui'
import { render, screen } from '@testing-library/preact'

describe(CountBadge, () => {
  it('shows the count as plain text', () => {
    render(<CountBadge count={5} />)

    expect(screen.getByText('5')).toBeTruthy()
  })
})
