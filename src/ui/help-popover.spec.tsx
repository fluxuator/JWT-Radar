// @vitest-environment jsdom
import { render, screen } from '@testing-library/preact'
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

describe('Settings popover placement', () => {
  // eslint-disable-next-line fluxuator/expand-objects -- Prettier collapses it again; fixed after eslint-config-fluxuator 5.2.0
  const trigger = (rect: { top: number; bottom: number; right: number }) =>
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      ...rect,
      left: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('keeps the popover inside the right edge of a narrow window', async () => {
    vi.stubGlobal('innerWidth', 360)
    vi.stubGlobal('innerHeight', 800)
    trigger({
      top: 100,
      bottom: 120,
      right: 355,
    })

    render(
      <HelpPopover id="help" dialogLabel="Help" triggerClassName="link" triggerContent="Open help">
        <p>Details</p>
      </HelpPopover>
    )
    await userEvent.click(screen.getByRole('button', { name: 'Open help' }))

    // The trigger's right edge would put the popover at 35px. It is clamped to 360 - 320 - 8 = 32px.
    expect(screen.getByRole('dialog', { name: 'Help' }).style.left).toBe('32px')
  })

  it('opens above the trigger when the space below is too short', async () => {
    vi.stubGlobal('innerWidth', 800)
    vi.stubGlobal('innerHeight', 300)
    trigger({
      top: 260,
      bottom: 280,
      right: 700,
    })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200)

    render(
      <HelpPopover id="help" dialogLabel="Help" triggerClassName="link" triggerContent="Open help">
        <p>Details</p>
      </HelpPopover>
    )
    await userEvent.click(screen.getByRole('button', { name: 'Open help' }))

    // Below would end at 286 + 200, past 292. Above starts at 260 - 6 - 200.
    expect(screen.getByRole('dialog', { name: 'Help' }).style.top).toBe('54px')
  })
})
