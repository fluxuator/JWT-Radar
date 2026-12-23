// @vitest-environment jsdom
import { render, screen } from '@testing-library/preact'

import { CountBadge } from './count-badge'

describe(CountBadge, () => {
  it('shows the count as plain text', () => {
    render(<CountBadge count={5} />)

    expect(screen.getByText('5')).toBeTruthy()
  })
})
