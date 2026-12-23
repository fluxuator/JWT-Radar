// @vitest-environment jsdom
import { render, screen } from '@testing-library/preact'

import { ExpiryView } from '../lib/token-view'

import { ExpiryChip, InfoChip } from './chip'

const VALID: ExpiryView = {
  status: 'normal',
  text: 'Expires in 4 days',
  short: '4 days',
  detail: 'Expires in 4 days (2026-12-19 15:04)',
}

describe(ExpiryChip, () => {
  it('keeps the pill with the long wording by default, for the DevTools panel', () => {
    const { container } = render(<ExpiryChip view={VALID} />)

    expect(screen.getByText('Expires in 4 days')).toBeTruthy()
    expect(container.innerHTML).toContain('class="chip tone-neutral"')
  })

  it.each([
    ['normal', 'neutral'],
    ['expiring', 'warning'],
    ['expired', 'error'],
    ['invalid', 'error'],
  ] as const)('shows a %s token as a %s badge', (status, tone) => {
    const { container } = render(<ExpiryChip view={{ ...VALID, status }} />)

    expect(container.innerHTML).toContain(`class="chip tone-${tone}"`)
  })

  describe('plain', () => {
    it('shows only the short wording, with no pill class', () => {
      const { container } = render(<ExpiryChip view={VALID} plain />)

      expect(screen.getByText('4 days')).toBeTruthy()
      expect(screen.queryByText('Expires in 4 days')).toBeNull()
      expect(container.innerHTML).not.toContain('class="chip ')
    })

    it('puts the full wording and the exact time in the tooltip and for screen readers', () => {
      render(<ExpiryChip view={VALID} plain />)

      expect(screen.getByTitle('Expires in 4 days (2026-12-19 15:04)')).toBeTruthy()
      expect(screen.getByText('Expires in 4 days (2026-12-19 15:04)').className).toBe('sr-only')
    })

    it('hides the short text from screen readers, so the long wording is read once', () => {
      render(<ExpiryChip view={VALID} plain />)

      expect(screen.getByText('4 days').getAttribute('aria-hidden')).toBe('true')
    })

    it.each([
      ['expiring', '5 min'],
      ['expired', 'Expired'],
      ['none', 'No expiry'],
    ] as const)('keeps the %s status class for the colour', (status, short) => {
      render(
        <ExpiryChip
          view={{
            ...VALID,
            status,
            short,
            detail: `${short} detail`,
          }}
          plain
        />
      )

      expect(screen.getByTitle(`${short} detail`).className).toContain(`status-${status}`)
    })
  })
})

describe(InfoChip, () => {
  it.each(['neutral', 'success', 'warning', 'error'] as const)('renders the %s tone as a badge', (tone) => {
    const { container } = render(<InfoChip text="Status" tone={tone} />)

    expect(container.innerHTML).toContain(`class="chip tone-${tone}"`)
    expect(screen.getByText('Status')).toBeTruthy()
  })
})
