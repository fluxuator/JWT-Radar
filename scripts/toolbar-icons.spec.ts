import { encodePng } from './toolbar-icons'

describe(encodePng, () => {
  it('writes a PNG signature and an RGBA header of the right size', () => {
    const png = encodePng(16, new Uint8ClampedArray(16 * 16 * 4))

    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(png.readUInt32BE(16)).toBe(16)
    expect(png.readUInt32BE(20)).toBe(16)
    expect(png[24]).toBe(8)
    expect(png[25]).toBe(6)
  })
})
