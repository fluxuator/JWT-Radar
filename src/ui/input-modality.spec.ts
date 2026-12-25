// @vitest-environment jsdom
import { trackInputModality } from '@fluxuator/plugwright/lib'

describe(trackInputModality, () => {
  it('marks the root as pointer after a press and as keyboard after a key, and keeps the focus where it is', () => {
    const button = document.createElement('button')

    document.body.append(button)
    button.focus()
    trackInputModality()

    document.dispatchEvent(new Event('pointerdown'))
    expect(document.documentElement.getAttribute('data-input')).toBe('pointer')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    expect(document.documentElement.getAttribute('data-input')).toBe('keyboard')
    expect(document.activeElement).toBe(button)
  })
})
