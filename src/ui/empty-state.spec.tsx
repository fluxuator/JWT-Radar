// @vitest-environment jsdom
import { EmptyState } from '@fluxuator/plugwright/ui'
import { render, screen, within } from '@testing-library/preact'

describe('EmptyState', () => {
  it('renders one shared layout with no actions wrapper when none are given', () => {
    render(<EmptyState icon="globe" title="Title" description="Description" />)

    const state = screen.getByTestId('empty-state')

    expect(within(state).getByText('Title')).toBeTruthy()
    expect(within(state).getByText('Description')).toBeTruthy()
    expect(within(state).queryByRole('button')).toBeNull()
  })

  it('renders the optional hint as text below the actions, with no button', () => {
    render(<EmptyState icon="globe" title="Title" description="Description" hint="Hint text" />)

    const state = screen.getByTestId('empty-state')

    expect(within(state).getByText('Hint text').className).toBe('empty-hint')
    expect(within(state).queryByRole('button')).toBeNull()
  })

  it('renders the given actions inside the state', () => {
    render(
      <EmptyState icon="globe" title="Title" description="Description" actions={<button type="button">Go</button>} />
    )

    expect(within(screen.getByTestId('empty-state')).getByRole('button', { name: 'Go' })).toBeTruthy()
  })

  it('renders the panel variant, and shows a given visual in place of the icon', () => {
    render(
      <EmptyState
        variant="panel"
        icon="globe"
        title="Title"
        description="Description"
        visual={<svg data-testid="custom" />}
      />
    )

    expect(screen.getByTestId('empty-state').className).toContain('is-panel')
    expect(screen.getByTestId('custom')).toBeTruthy()
  })
})
