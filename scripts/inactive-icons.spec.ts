import { drawRings, encodePng, LAYOUTS, RING_COLORS, Size } from './inactive-icons'

const SIZES: Size[] = [16, 24, 32]
const alphaAt = (pixels: Uint8Array, size: number, x: number, y: number): number => pixels[(y * size + x) * 4 + 3]

describe(drawRings, () => {
  it.each(SIZES)('%ipx: transparent corners and centre, so there is no background square', (size) => {
    const pixels = drawRings(size, RING_COLORS.light)

    expect(alphaAt(pixels, size, 0, 0)).toBe(0)
    expect(alphaAt(pixels, size, size - 1, size - 1)).toBe(0)
    expect(alphaAt(pixels, size, size / 2, size / 2)).toBe(0)
  })

  it.each(SIZES)('%ipx: three rings along a row through the centre', (size) => {
    const pixels = drawRings(size, RING_COLORS.light)
    const row = size / 2
    let rings = 0
    let inRing = false

    for (let x = size / 2; x < size; x += 1) {
      const solid = alphaAt(pixels, size, x, row) > 40

      if (solid && !inRing) {
        rings += 1
      }
      inRing = solid
    }

    expect(rings).toBe(3)
  })

  it.each(SIZES)('%ipx: the rings are evenly spaced and centred', (size) => {
    const [first, second, third] = LAYOUTS[size].radii

    expect(second - first).toBeCloseTo(third - second, 5)

    const pixels = drawRings(size, RING_COLORS.dark)

    // Mirrored about the centre, left to right and top to bottom.
    for (let offset = 0; offset < size / 2; offset += 1) {
      expect(alphaAt(pixels, size, size / 2 + offset, size / 2 - 1)).toBe(
        alphaAt(pixels, size, size / 2 - 1 - offset, size / 2 - 1)
      )
      expect(alphaAt(pixels, size, size / 2 - 1, size / 2 + offset)).toBe(
        alphaAt(pixels, size, size / 2 - 1, size / 2 - 1 - offset)
      )
    }
  })

  it('keeps the outer ring inside the canvas', () => {
    for (const size of SIZES) {
      const { radii, width } = LAYOUTS[size]

      expect(radii[2] + width / 2).toBeLessThanOrEqual(size / 2)
    }
  })
})

describe(encodePng, () => {
  it('writes a PNG signature and an RGBA header of the right size', () => {
    const png = encodePng(16, drawRings(16, RING_COLORS.light))

    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(png.readUInt32BE(16)).toBe(16)
    expect(png.readUInt32BE(20)).toBe(16)
    expect(png[24]).toBe(8)
    expect(png[25]).toBe(6)
  })
})
