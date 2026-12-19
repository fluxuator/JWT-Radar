import { IconState } from './icon-state'
import {
  drawToolbarIcon,
  drawToolbarIcons,
  restingBeamAngle,
  TOOLBAR_ICON_SIZES,
  TOOLBAR_PALETTES,
} from './toolbar-icon'

const STATES: IconState[] = ['inactive', 'unsupported', 'waiting', 'active', 'paused', 'copied', 'expired']
const THEMES = ['light', 'dark'] as const

type Rgb = readonly [number, number, number]

/** Number of solid pixels (alpha 255) that have this colour. Solid ones are untouched by antialiasing. */
function solidPixels(data: Uint8ClampedArray, color: Rgb): number {
  let found = 0

  for (let at = 0; at < data.length; at += 4) {
    if (
      data[at + 3] === 255 &&
      Math.abs(data[at] - color[0]) < 8 &&
      Math.abs(data[at + 1] - color[1]) < 8 &&
      Math.abs(data[at + 2] - color[2]) < 8
    ) {
      found += 1
    }
  }

  return found
}

const alphaAt = (data: Uint8ClampedArray, size: number, x: number, y: number): number => data[(y * size + x) * 4 + 3]

/** Pixels that are fully opaque and (almost) white: the symbol of an overlay, which antialiasing may tint a little. */
function whitePixels(data: Uint8ClampedArray): number {
  let found = 0

  for (let at = 0; at < data.length; at += 4) {
    found += data[at + 3] === 255 && data[at] > 215 && data[at + 1] > 215 && data[at + 2] > 215 ? 1 : 0
  }

  return found
}

/** The box around every painted pixel, in px. */
function paintedBox(data: Uint8ClampedArray, size: number) {
  let left = size
  let right = -1
  let top = size
  let bottom = -1

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (alphaAt(data, size, x, y) > 0) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
  }

  return { width: right - left + 1, height: bottom - top + 1 }
}

/** Where the solid pixels of a colour are: their centre, and the lowest and rightmost edge, in 0 to 1 of the size. */
function solidSpread(data: Uint8ClampedArray, size: number, color: Rgb) {
  let count = 0
  let sumX = 0
  let sumY = 0
  let lowest = 0
  let rightmost = 0

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const at = (y * size + x) * 4

      if (
        data[at + 3] === 255 &&
        Math.abs(data[at] - color[0]) < 8 &&
        Math.abs(data[at + 1] - color[1]) < 8 &&
        Math.abs(data[at + 2] - color[2]) < 8
      ) {
        count += 1
        sumX += x + 0.5
        sumY += y + 0.5
        lowest = Math.max(lowest, y + 1)
        rightmost = Math.max(rightmost, x + 1)
      }
    }
  }

  return { count, x: sumX / count / size, y: sumY / count / size, lowest: lowest / size, rightmost: rightmost / size }
}

describe(drawToolbarIcon, () => {
  describe.each(THEMES)('%s set', (theme) => {
    describe.each(TOOLBAR_ICON_SIZES)('%ipx', (size) => {
      it.each(STATES)('%s: has a transparent background, not a square', (state) => {
        const { data } = drawToolbarIcon(state, theme, size)
        let painted = 0

        for (let at = 3; at < data.length; at += 4) {
          painted += data[at] > 0 ? 1 : 0
        }

        expect(alphaAt(data, size, 0, 0)).toBe(0)
        expect(alphaAt(data, size, size - 1, 0)).toBe(0)
        expect(alphaAt(data, size, 0, size - 1)).toBe(0)
        expect(painted / (size * size)).toBeLessThan(0.88)
        expect(painted).toBeGreaterThan(0)
      })
    })

    it('draws every state differently, except idle which is the same radar as waiting', () => {
      for (const size of TOOLBAR_ICON_SIZES) {
        const seen = new Set<string>()

        for (const state of STATES) {
          seen.add(drawToolbarIcon(state, theme, size).data.join())
        }

        expect(seen.size).toBe(STATES.length)
        expect(drawToolbarIcon('idle', theme, size).data).toEqual(drawToolbarIcon('waiting', theme, size).data)
      }
    })

    it.each(TOOLBAR_ICON_SIZES)('%ipx: each state carries its own colour and no other state colour', (size) => {
      const palette = TOOLBAR_PALETTES[theme]
      const [pink, violet, cyan] = palette.markers
      const colours = (state: IconState) => {
        const { data } = drawToolbarIcon(state, theme, size)

        return {
          beam: solidPixels(data, palette.beam),
          pink: solidPixels(data, pink),
          violet: solidPixels(data, violet),
          cyan: solidPixels(data, cyan),
          amber: solidPixels(data, palette.amber),
          green: solidPixels(data, palette.green),
          slate: solidPixels(data, palette.slate),
        }
      }

      expect(colours('inactive')).toEqual({ beam: 0, pink: 0, violet: 0, cyan: 0, amber: 0, green: 0, slate: 0 })
      expect(colours('unsupported')).toMatchObject({ beam: 0, pink: 0, violet: 0, cyan: 0, amber: 0, green: 0 })
      expect(colours('unsupported').slate).toBeGreaterThan(0)
      expect(colours('waiting')).toMatchObject({ pink: 0, violet: 0, amber: 0, green: 0, slate: 0 })
      expect(colours('waiting').beam).toBeGreaterThan(0)
      expect(colours('active').pink).toBeGreaterThan(0)
      expect(colours('active').violet).toBeGreaterThan(0)
      expect(colours('active').cyan + colours('active').beam).toBeGreaterThan(0)
      expect(colours('paused')).toMatchObject({ beam: 0, pink: 0, violet: 0, green: 0, slate: 0 })
      expect(colours('paused').amber).toBeGreaterThan(0)
      expect(colours('copied')).toMatchObject({ beam: 0, pink: 0, violet: 0, amber: 0, slate: 0 })
      expect(colours('copied').green).toBeGreaterThan(0)
      expect(colours('expired')).toMatchObject({ beam: 0, pink: 0, violet: 0, green: 0, slate: 0 })
      expect(colours('expired').amber).toBeGreaterThan(0)
    })
  })

  it('moves the beam with the angle, so a sweep frame differs from the resting icon', () => {
    const resting = drawToolbarIcon('active', 'light', 32).data
    const turned = drawToolbarIcon('active', 'light', 32, { beamAngle: -90 }).data

    expect(turned).not.toEqual(resting)
    expect(drawToolbarIcon('active', 'light', 32, { beamAngle: restingBeamAngle() }).data).toEqual(resting)
  })

  it('points the resting beam at the cyan marker, up and to the right', () => {
    expect(restingBeamAngle()).toBeLessThan(0)
    expect(restingBeamAngle()).toBeGreaterThan(-70)
  })

  it('keeps the sleep marks away from the paused radar when it scans: no amber without a pause', () => {
    for (const state of ['waiting', 'active', 'inactive', 'unsupported'] as const) {
      expect(solidPixels(drawToolbarIcon(state, 'dark', 32).data, TOOLBAR_PALETTES.dark.amber)).toBe(0)
    }
  })

  it.each(TOOLBAR_ICON_SIZES)(
    '%ipx: the radar fills at least 90% of the canvas, with room left at the edge',
    (size) => {
      for (const state of ['waiting', 'active', 'inactive'] as const) {
        const { width, height } = paintedBox(drawToolbarIcon(state, 'light', size).data, size)

        expect(width).toBeGreaterThanOrEqual(size * 0.9)
        expect(height).toBeGreaterThanOrEqual(size * 0.9)
        expect(width).toBeLessThanOrEqual(size)
      }
    }
  )

  describe.each(['paused', 'copied', 'expired', 'unsupported'] as const)('the %s overlay', (state) => {
    const fill = { paused: 'amber', copied: 'green', expired: 'amber', unsupported: 'slate' } as const

    it.each(TOOLBAR_ICON_SIZES)('%ipx: is a coloured disc with a white symbol, in the upper right', (size) => {
      const { data } = drawToolbarIcon(state, 'dark', size)
      const disc = solidSpread(data, size, TOOLBAR_PALETTES.dark[fill[state]])

      expect(disc.count).toBeGreaterThan(size / 2)
      expect(whitePixels(data)).toBeGreaterThan(0)
      // Upper right, so Chrome's own count badge at the lower right never covers it.
      expect(disc.x).toBeGreaterThan(0.55)
      expect(disc.y).toBeLessThan(0.45)
      expect(disc.lowest).toBeLessThanOrEqual(0.66)
    })

    it('draws no overlay on the scanning radar', () => {
      expect(whitePixels(drawToolbarIcon('waiting', 'dark', 32).data)).toBe(0)
    })

    it('cuts the rings away around the disc, so the gap is transparent and not a painted background', () => {
      const scanning = drawToolbarIcon('waiting', 'light', 32).data
      const { data } = drawToolbarIcon(state, 'light', 32)
      const centre = { x: 22, y: 11 }
      let ringUnderGap = 0
      let leftInGap = 0

      for (let y = 0; y < 32; y += 1) {
        for (let x = 0; x < 32; x += 1) {
          const distance = Math.hypot(x + 0.5 - centre.x, y + 0.5 - centre.y)

          if (distance >= 9.7 && distance <= 9.9) {
            ringUnderGap += alphaAt(scanning, 32, x, y) > 128 ? 1 : 0
            leftInGap += alphaAt(data, 32, x, y) > 90 ? 1 : 0
          }
        }
      }

      expect(ringUnderGap).toBeGreaterThan(0)
      expect(leftInGap).toBe(0)
    })
  })

  it('keeps the colour markers out of the lower right, where Chrome draws its count badge', () => {
    for (const size of TOOLBAR_ICON_SIZES) {
      const { data } = drawToolbarIcon('active', 'light', size)

      for (const marker of TOOLBAR_PALETTES.light.markers) {
        const spread = solidSpread(data, size, marker)

        expect(spread.count).toBeGreaterThan(0)
        expect(spread.x < 0.7 || spread.y < 0.55).toBe(true)
      }
    }
  })

  it('draws the pause bars at 16 px and the sleep marks from 24 px, and either one on request', () => {
    const at = (size: 16 | 24 | 32, pausedMark?: 'sleep' | 'pause') =>
      drawToolbarIcon('paused', 'light', size, { pausedMark }).data

    expect(at(16)).toEqual(at(16, 'pause'))
    expect(at(24)).toEqual(at(24, 'sleep'))
    expect(at(32)).toEqual(at(32, 'sleep'))
    expect(at(32, 'pause')).not.toEqual(at(32, 'sleep'))
  })

  it('keeps the two sleep Zs apart from each other inside the disc', () => {
    const { data } = drawToolbarIcon('paused', 'light', 32, { pausedMark: 'sleep' })
    const white = (x: number, y: number) => alphaAt(data, 32, x, y) === 255 && data[(y * 32 + x) * 4 + 2] > 215

    // The big Z is lower left in the disc and the small one upper right, with a transparent diagonal between them.
    let big = 0
    let small = 0

    for (let y = 0; y < 32; y += 1) {
      for (let x = 0; x < 32; x += 1) {
        if (white(x, y)) {
          big += x + 0.5 < 22 && y + 0.5 > 11 ? 1 : 0
          small += x + 0.5 > 23 && y + 0.5 < 8.5 ? 1 : 0
        }
      }
    }

    expect(big).toBeGreaterThan(small)
    expect(small).toBeGreaterThan(0)
  })
})

describe(drawToolbarIcons, () => {
  it('draws the three toolbar sizes', () => {
    const sizes = drawToolbarIcons('expired', 'dark')

    expect(Object.keys(sizes)).toEqual(['16', '24', '32'])
    expect(sizes[24].data).toHaveLength(24 * 24 * 4)
  })
})
