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
        expect(painted / (size * size)).toBeLessThan(0.8)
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
        }
      }

      expect(colours('inactive')).toEqual({ beam: 0, pink: 0, violet: 0, cyan: 0, amber: 0, green: 0 })
      expect(colours('unsupported')).toEqual({ beam: 0, pink: 0, violet: 0, cyan: 0, amber: 0, green: 0 })
      expect(colours('waiting')).toMatchObject({ pink: 0, violet: 0, amber: 0, green: 0 })
      expect(colours('waiting').beam).toBeGreaterThan(0)
      expect(colours('active').pink).toBeGreaterThan(0)
      expect(colours('active').violet).toBeGreaterThan(0)
      expect(colours('active').cyan + colours('active').beam).toBeGreaterThan(0)
      expect(colours('paused')).toMatchObject({ beam: 0, pink: 0, violet: 0, green: 0 })
      expect(colours('paused').amber).toBeGreaterThan(0)
      expect(colours('copied')).toMatchObject({ beam: 0, pink: 0, violet: 0, amber: 0 })
      expect(colours('copied').green).toBeGreaterThan(0)
      expect(colours('expired')).toMatchObject({ beam: 0, pink: 0, violet: 0, green: 0 })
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
    expect(restingBeamAngle()).toBeGreaterThan(-45)
  })

  it('keeps the sleep marks away from the paused radar when it scans: no amber without a pause', () => {
    for (const state of ['waiting', 'active', 'inactive', 'unsupported'] as const) {
      expect(solidPixels(drawToolbarIcon(state, 'dark', 32).data, TOOLBAR_PALETTES.dark.amber)).toBe(0)
    }
  })

  it('cuts the rings under a mark instead of painting a background behind it', () => {
    const scanning = drawToolbarIcon('waiting', 'light', 32).data
    const sleeping = drawToolbarIcon('paused', 'light', 32).data

    // The inner ring passes here when the radar scans. The big Z cuts a round notch into it.
    expect(alphaAt(scanning, 32, 12, 16)).toBeGreaterThan(0)
    expect(alphaAt(sleeping, 32, 12, 16)).toBe(0)
  })
})

describe(drawToolbarIcons, () => {
  it('draws the three toolbar sizes', () => {
    const sizes = drawToolbarIcons('expired', 'dark')

    expect(Object.keys(sizes)).toEqual(['16', '24', '32'])
    expect(sizes[24].data).toHaveLength(24 * 24 * 4)
  })
})
