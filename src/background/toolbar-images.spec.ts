import { drawToolbarIcons } from '../lib/toolbar-icon'

import { toolbarImages } from './toolbar-images'

class FakeImageData {
  constructor(
    readonly data: Uint8ClampedArray,
    readonly width: number,
    readonly height: number
  ) {}
}

beforeEach(() => {
  vi.stubGlobal('ImageData', FakeImageData)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(toolbarImages, () => {
  it('gives Chrome one image per toolbar size, square and sized to match', () => {
    const images = toolbarImages('active', 'light')

    for (const size of [16, 24, 32] as const) {
      expect(images[size]).toMatchObject({ width: size, height: size })
      expect(images[size].data).toHaveLength(size * size * 4)
    }
  })

  it('draws a state once per icon set and keeps it', () => {
    expect(toolbarImages('paused', 'dark')).toBe(toolbarImages('paused', 'dark'))
    expect(toolbarImages('paused', 'dark')).not.toBe(toolbarImages('paused', 'light'))
    expect(toolbarImages('paused', 'dark')).not.toBe(toolbarImages('active', 'dark'))
  })

  it('hands Chrome the same pause drawing in every size and icon set of a paused site', () => {
    for (const theme of ['light', 'dark'] as const) {
      const drawnIcons = drawToolbarIcons('paused', theme)

      for (const size of [16, 24, 32] as const) {
        expect(Array.from(toolbarImages('paused', theme)[size].data)).toEqual(Array.from(drawnIcons[size].data))
      }
    }
  })
})
