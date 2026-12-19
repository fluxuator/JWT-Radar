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
})
