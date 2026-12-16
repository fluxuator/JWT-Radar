// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the radar is aria-hidden SVG, so it has no role or name to query */
import { render } from '@testing-library/react'

import { RADAR_COLORS, RADAR_MAX_MARKERS, radarLayout, radarOverflowCount, RadarToken, TokenRadar } from './token-radar'

const MIN_DISTANCE = 14
const CENTRE = 56

/** Synthetic fingerprints: 16 hex digits, the same shape as the popup's token fingerprints. */
function ids(count: number): string[] {
  return Array.from({ length: count }, (_, index) =>
    (0x1a2b3c4d00000000 + index * 0x9e3779b1).toString(16).padStart(16, '0')
  )
}

function distance(left: { x: number; y: number }, right: { x: number; y: number }): number {
  return Math.hypot(left.x - right.x, left.y - right.y)
}

describe(radarLayout, () => {
  it('returns no markers for no tokens', () => {
    expect(radarLayout([])).toEqual([])
  })

  it('keeps a token where it is when other tokens are added or removed', () => {
    const [first, second, third] = ids(3)
    const alone = radarLayout([first])
    const withOthers = radarLayout([first, second, third])
    const afterRemoval = radarLayout([first, third])

    expect(withOthers[0]).toEqual(alone[0])
    expect(afterRemoval[0]).toEqual(alone[0])
  })

  it('keeps every marker inside the radar and apart from the others, up to the cap', () => {
    const markers = radarLayout(ids(RADAR_MAX_MARKERS))

    for (const marker of markers) {
      const radius = distance(marker, { x: CENTRE, y: CENTRE })

      expect(radius).toBeGreaterThanOrEqual(17)
      expect(radius).toBeLessThanOrEqual(38)
    }

    for (let index = 0; index < markers.length; index++) {
      for (let other = index + 1; other < markers.length; other++) {
        expect(distance(markers[index], markers[other])).toBeGreaterThanOrEqual(MIN_DISTANCE)
      }
    }
  })

  it('colours each marker from the brand palette', () => {
    for (const marker of radarLayout(ids(5))) {
      expect(RADAR_COLORS).toContain(marker.color)
    }
  })

  it('draws at most twelve markers, and leaves the rest to the overflow count', () => {
    const tokens = ids(RADAR_MAX_MARKERS + 2)

    expect(radarLayout(tokens)).toHaveLength(RADAR_MAX_MARKERS - 1)
    expect(radarOverflowCount(tokens.length)).toBe(3)
  })

  it('has no overflow count at or under the cap', () => {
    expect(radarOverflowCount(RADAR_MAX_MARKERS)).toBe(0)
  })
})

describe(TokenRadar, () => {
  const token = (id: string, lastSeen = 1): RadarToken => ({ id, lastSeen })

  it('draws one marker per token', () => {
    const { container } = render(<TokenRadar tokens={ids(3).map((id) => token(id))} animated />)

    expect(container.querySelectorAll('.token-radar-marker')).toHaveLength(3)
  })

  it('marks the sweep as animated or paused, and leaves the markers still', () => {
    const { container, rerender } = render(<TokenRadar tokens={[token(ids(1)[0])]} animated />)

    expect(container.querySelector('svg')?.getAttribute('data-animated')).toBe('true')

    rerender(<TokenRadar tokens={[token(ids(1)[0])]} animated={false} />)

    expect(container.querySelector('svg')?.getAttribute('data-animated')).toBe('false')
  })

  it('fades in only the token that appeared since the last render', () => {
    const [first, second] = ids(2)
    const { container, rerender } = render(<TokenRadar tokens={[token(first)]} animated />)

    rerender(<TokenRadar tokens={[token(first), token(second)]} animated />)

    const entering = container.querySelectorAll('.token-radar-enter')

    expect(entering).toHaveLength(1)
    expect(container.querySelectorAll('.token-radar-marker')).toHaveLength(2)
  })

  it('rings a marker once when its token is detected again, and not for a new token', () => {
    const [first] = ids(1)
    const { container, rerender } = render(<TokenRadar tokens={[token(first, 1)]} animated />)

    expect(container.querySelectorAll('.token-radar-ring')).toHaveLength(0)

    rerender(<TokenRadar tokens={[token(first, 2)]} animated />)

    expect(container.querySelectorAll('.token-radar-ring')).toHaveLength(1)
    expect(container.querySelectorAll('.token-radar-enter')).toHaveLength(0)
  })

  it('shows the count of tokens that have no marker in the overflow chip', () => {
    const { container } = render(<TokenRadar tokens={ids(RADAR_MAX_MARKERS + 1).map((id) => token(id))} animated />)

    expect(container.querySelector('.token-radar-overflow text')?.textContent).toBe('+2')
    expect(container.querySelectorAll('.token-radar-marker')).toHaveLength(RADAR_MAX_MARKERS - 1)
  })

  it('never writes a token id into the markup', () => {
    const [first] = ids(1)
    const { container } = render(<TokenRadar tokens={[token(first)]} animated />)

    expect(container.innerHTML).not.toContain(first)
  })
})
