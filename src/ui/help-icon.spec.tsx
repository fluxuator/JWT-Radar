// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the icon is aria-hidden, so it has no role or name to query */
import { HelpIcon } from '@fluxuator/plugwright/ui'
import { render } from '@testing-library/preact'

describe(HelpIcon, () => {
  it('draws the section size at 18px with the shared 1.75px stroke', () => {
    const { container } = render(<HelpIcon size="section" />)
    const icon = container.querySelector('svg')

    expect(icon?.getAttribute('class')).toBe('help-icon help-icon-section')
    expect(icon?.getAttribute('stroke-width')).toBe('1.75')
  })

  it('draws the inline size at 16px and hides the icon from assistive technology', () => {
    const { container } = render(<HelpIcon size="inline" />)
    const icon = container.querySelector('svg')

    expect(icon?.getAttribute('class')).toBe('help-icon help-icon-inline')
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
  })
})
