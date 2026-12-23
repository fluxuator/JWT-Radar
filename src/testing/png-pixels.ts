import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

export interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

/** Reads an 8-bit, non-interlaced RGBA PNG. Enough for the bundled icons, and for nothing else. */
export function decodeRgbaPng(file: string): {
  width: number
  height: number
  at(x: number, y: number): Rgba
} {
  const buf = readFileSync(file)
  const idat: Buffer[] = []
  let width = 0
  let height = 0
  let offset = 8

  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset)
    const type = buf.toString('ascii', offset + 4, offset + 8)
    const data = buf.subarray(offset + 8, offset + 8 + length)

    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
    }
    if (type === 'IDAT') {
      idat.push(data)
    }
    offset += 12 + length
  }

  const raw = inflateSync(Buffer.concat(idat))
  const bpp = 4
  const stride = width * bpp
  const out = Buffer.alloc(stride * height)

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]

    for (let x = 0; x < stride; x++) {
      const cur = raw[y * (stride + 1) + 1 + x]
      const left = x >= bpp ? out[y * stride + x - bpp] : 0
      const up = y > 0 ? out[(y - 1) * stride + x] : 0
      const upLeft = x >= bpp && y > 0 ? out[(y - 1) * stride + x - bpp] : 0
      let value: number

      if (filter === 0) {
        value = cur
      } else if (filter === 1) {
        value = cur + left
      } else if (filter === 2) {
        value = cur + up
      } else if (filter === 3) {
        value = cur + ((left + up) >> 1)
      } else {
        const estimate = left + up - upLeft
        const pLeft = Math.abs(estimate - left)
        const pUp = Math.abs(estimate - up)
        const pUpLeft = Math.abs(estimate - upLeft)

        value = cur + (pLeft <= pUp && pLeft <= pUpLeft ? left : pUp <= pUpLeft ? up : upLeft)
      }
      out[y * stride + x] = value & 255
    }
  }

  return {
    width,
    height,
    at: (x, y) => {
      const i = y * stride + x * bpp

      return {
        r: out[i],
        g: out[i + 1],
        b: out[i + 2],
        a: out[i + 3],
      }
    },
  }
}

export const toHex = ({ r, g, b }: Rgba): string =>
  `#${[r, g, b]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`
