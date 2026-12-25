// @vitest-environment jsdom

import { PopupStateAction } from '@fluxuator/plugwright/ui'
import { fireEvent, render, screen } from '@testing-library/preact'

const renderAction = () =>
  render(
    <PopupStateAction visual={<span />} label="Scanning on" actionLabel="Pause scanning" overlay="pause" swapLabel />
  )

/** jsdom has no :focus-visible. The stub says whether the browser would draw the keyboard ring on this button. */
const focusVisible = (button: HTMLElement, visible: boolean) => {
  vi.spyOn(button, 'matches').mockImplementation((selector: string) => selector === ':focus-visible' && visible)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe(PopupStateAction, () => {
  it('shows the action while the pointer is over it and hides it when the pointer leaves', () => {
    renderAction()

    const button = screen.getByRole('button')

    fireEvent.pointerEnter(button)
    expect(button.className).toContain('is-engaged')
    fireEvent.pointerLeave(button)
    expect(button.className).not.toContain('is-engaged')
  })

  it('keeps the action after the pointer leaves when focus came from the keyboard', () => {
    renderAction()

    const button = screen.getByRole('button')

    focusVisible(button, true)

    fireEvent.focus(button)
    fireEvent.pointerEnter(button)
    fireEvent.pointerLeave(button)
    expect(button.className).toContain('is-engaged')
    fireEvent.blur(button)
    expect(button.className).not.toContain('is-engaged')
  })

  it('does not keep the action after a mouse click left focus on the button', () => {
    renderAction()

    const button = screen.getByRole('button')

    focusVisible(button, false)

    fireEvent.pointerEnter(button)
    fireEvent.focus(button)
    fireEvent.pointerLeave(button)
    expect(button.className).not.toContain('is-engaged')
  })

  it('shows the action when a key is pressed on a button that a click focused', () => {
    renderAction()

    const button = screen.getByRole('button')

    focusVisible(button, false)

    fireEvent.focus(button)
    fireEvent.keyDown(button, { key: 'Tab' })
    expect(button.className).toContain('is-engaged')
  })
})
