// @vitest-environment jsdom
import { ErrorStatus, SuccessStatus } from '@fluxuator/plugwright/ui'
import { render, screen } from '@testing-library/preact'

describe(SuccessStatus, () => {
  it('reads the text in the success colour, with a check mark beside it', () => {
    const { container } = render(<SuccessStatus>Copied to clipboard</SuccessStatus>)

    expect(screen.getByText('Copied to clipboard')).toBeTruthy()
    expect(container.innerHTML).toContain('copy-status-ok')
  })
})

describe(ErrorStatus, () => {
  it('reads the text in the error colour, with an alert mark beside it', () => {
    const { container } = render(<ErrorStatus>Could not copy the token. Try again.</ErrorStatus>)

    expect(screen.getByText('Could not copy the token. Try again.')).toBeTruthy()
    expect(container.innerHTML).toContain('copy-status-error')
  })
})
