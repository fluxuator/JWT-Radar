// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'

import { EmptyState } from './empty-state'

describe('EmptyState', () => {
  it('renders one shared layout with no actions wrapper when none are given', () => {
    render(<EmptyState icon="globe" title="Title" description="Description" />)

    const state = screen.getByTestId('empty-state')

    expect(within(state).getByText('Title')).toBeTruthy()
    expect(within(state).getByText('Description')).toBeTruthy()
    expect(within(state).queryByRole('button')).toBeNull()
  })

  it('renders the given actions inside the state', () => {
    render(
      <EmptyState icon="globe" title="Title" description="Description" actions={<button type="button">Go</button>} />
    )

    expect(within(screen.getByTestId('empty-state')).getByRole('button', { name: 'Go' })).toBeTruthy()
  })
})
