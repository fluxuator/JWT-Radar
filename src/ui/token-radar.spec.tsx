// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the radar is aria-hidden SVG, so it has no role or name to query */
import { render } from '@testing-library/preact'

import {
  angleAround,
  RADAR_COLORS,
  RADAR_MAX_MARKERS,
  radarLayout,
  radarOverflowCount,
  RadarToken,
  SWEEP_MS,
  sweepPhaseMs,
  TokenRadar,
} from './token-radar'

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

describe('inactive tokens', () => {
  const token = (id: string, inactive = false, lastSeen = 1): RadarToken => ({
    id,
    lastSeen,
    inactive,
  })

  it('draws an inactive token as a grey marker beside the coloured ones', () => {
    const [active, expired] = ids(2)
    const { container } = render(<TokenRadar tokens={[token(active), token(expired, true)]} animated />)

    expect(container.querySelectorAll('.token-radar-marker')).toHaveLength(2)
    expect(container.querySelectorAll('.token-radar-marker.is-inactive')).toHaveLength(1)
  })

  it('gives an inactive marker no pulse and no ring, while the active one keeps its pulse', () => {
    const [active, expired] = ids(2)
    const { container, rerender } = render(<TokenRadar tokens={[token(active), token(expired, true, 1)]} animated />)

    expect(container.querySelectorAll('.token-radar-pulse')).toHaveLength(1)

    rerender(<TokenRadar tokens={[token(active), token(expired, true, 2)]} animated />)

    expect(container.querySelectorAll('.token-radar-ring')).toHaveLength(0)
  })

  it('turns a marker grey in place when its token expires, without moving it', () => {
    const [first] = ids(1)
    const { container, rerender } = render(<TokenRadar tokens={[token(first)]} animated />)
    const before = container.querySelector('.token-radar-core')?.getAttribute('cx')

    rerender(<TokenRadar tokens={[token(first, true)]} animated />)

    expect(container.querySelectorAll('.token-radar-marker.is-inactive')).toHaveLength(1)
    expect(container.querySelector('.token-radar-core')?.getAttribute('cx')).toBe(before)
  })
})

describe(angleAround, () => {
  it('measures clockwise from the right, the way the beam turns', () => {
    expect(angleAround(CENTRE + 10, CENTRE)).toBe(0)
    expect(angleAround(CENTRE, CENTRE + 10)).toBe(90)
    expect(angleAround(CENTRE - 10, CENTRE)).toBe(180)
    expect(angleAround(CENTRE, CENTRE - 10)).toBe(270)
  })
})

describe(sweepPhaseMs, () => {
  it('peaks a marker at the instant the beam is on it', () => {
    // The beam is at angle A when the clock is at (A / 360) of a turn. The marker at A must be at the start of its cycle.
    for (const angle of [0, 45, 90, 200, 359]) {
      const beamOnMarkerAt = (angle / 360) * SWEEP_MS + 7 * SWEEP_MS

      expect(sweepPhaseMs(beamOnMarkerAt, angle)).toBeCloseTo(0, 6)
    }
  })

  it('stays inside one turn, also for a time before the crossing', () => {
    expect(sweepPhaseMs(0, 270)).toBeCloseTo(SWEEP_MS * 0.25, 6)
    expect(sweepPhaseMs(123_456, 10)).toBeGreaterThanOrEqual(0)
    expect(sweepPhaseMs(123_456, 10)).toBeLessThan(SWEEP_MS)
  })

  it('is the same cycle for a radar or a marker that appears later, so nothing drifts', () => {
    const angle = 120
    const early = sweepPhaseMs(1000, angle)
    const later = sweepPhaseMs(1000 + 5 * SWEEP_MS, angle)

    expect(later).toBeCloseTo(early, 6)
  })
})

describe('radar pulses', () => {
  const token = (id: string): RadarToken => ({ id, lastSeen: 1 })

  it('gives the beam and every marker a delay from the shared clock while animated', () => {
    const { container } = render(<TokenRadar tokens={ids(3).map(token)} animated />)
    const delays = [
      container.querySelector('.token-radar-beam'),
      ...container.querySelectorAll('.token-radar-marker'),
    ].map((node) => (node as SVGElement).style.getPropertyValue('--radar-sweep-delay'))

    expect(delays).toHaveLength(4)

    for (const delay of delays) {
      expect(delay).toMatch(/^-?\d+(\.\d+)?ms$/)
    }
  })

  it('draws one pulse ring per marker only while animated, and none when paused', () => {
    const { container, rerender } = render(<TokenRadar tokens={ids(3).map(token)} animated />)

    expect(container.querySelectorAll('.token-radar-pulse')).toHaveLength(3)

    rerender(<TokenRadar tokens={ids(3).map(token)} animated={false} />)

    expect(container.querySelectorAll('.token-radar-pulse')).toHaveLength(0)
    expect(container.querySelectorAll('.token-radar-core')).toHaveLength(3)
  })
})
