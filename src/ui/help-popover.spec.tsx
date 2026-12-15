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

  describe('with a heading', () => {
    function setupTitled() {
      render(
        <HelpPopover
          id="help"
          dialogLabel="Help"
          heading="Help title"
          triggerClassName="link"
          triggerContent="Open help"
        >
          <p>Details</p>
        </HelpPopover>
      )
    }

    it('names the dialog by its heading and puts focus on Close when it opens', async () => {
      setupTitled()
      await userEvent.click(screen.getByRole('button', { name: 'Open help' }))

      expect(screen.getByRole('dialog', { name: 'Help title' })).toBeTruthy()

      // Focus is on Close, so Enter dismisses the popover.
      await userEvent.keyboard('{Enter}')

      expect(screen.queryByRole('dialog', { name: 'Help title' })).toBeNull()
    })

    it('closes on Escape and gives focus back to the trigger', async () => {
      setupTitled()
      await userEvent.click(screen.getByRole('button', { name: 'Open help' }))
      await userEvent.keyboard('{Escape}')

      expect(screen.queryByRole('dialog', { name: 'Help title' })).toBeNull()

      // Focus is back on the trigger, so Enter opens the popover again.
      await userEvent.keyboard('{Enter}')

      expect(screen.getByRole('dialog', { name: 'Help title' })).toBeTruthy()
    })

    it('closes with the Close button and gives focus back to the trigger', async () => {
      setupTitled()
      await userEvent.click(screen.getByRole('button', { name: 'Open help' }))
      await userEvent.click(screen.getByRole('button', { name: 'Close' }))

      expect(screen.queryByRole('dialog', { name: 'Help title' })).toBeNull()

      await userEvent.keyboard('{Enter}')

      expect(screen.getByRole('dialog', { name: 'Help title' })).toBeTruthy()
    })
  })
})
