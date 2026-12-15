// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { HelpPopover } from './help-popover'

function setup() {
  render(
    <>
      <p>Outside</p>
      <HelpPopover id="help" dialogLabel="Help" triggerClassName="link" triggerContent="Open help">
        <p>Details</p>
      </HelpPopover>
    </>
  )
}

describe(HelpPopover, () => {
  it('opens on the trigger and closes on Escape', async () => {
    setup()

    await userEvent.click(screen.getByRole('button', { name: 'Open help' }))
    expect(screen.getByRole('dialog', { name: 'Help' })).toBeTruthy()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Help' })).toBeNull()
  })

  it('closes when the user clicks outside it', async () => {
    setup()

    await userEvent.click(screen.getByRole('button', { name: 'Open help' }))
    await userEvent.click(screen.getByText('Outside'))

    expect(screen.queryByRole('dialog', { name: 'Help' })).toBeNull()
  })
})
