// Draws the inactive toolbar icons: three thin, evenly spaced radar rings on a transparent background.
//   node scripts/inactive-icons.ts   writes public/icons/{light,dark}/inactive-{16,24,32}.png
// The icons are drawn here instead of exported from a design tool, so the ring positions stay exact. Every ring is
// centred on the middle of the canvas and antialiased by sampling each pixel on a fine grid.
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

export type Size = 16 | 24 | 32

interface Layout {
  /** Ring radii in pixels, evenly spaced. The outer ring ends half a pixel inside the canvas edge. */
  radii: [number, number, number]
  /** Stroke width in pixels. */
  width: number
}

/**
 * Hand-tuned per size. At 16 and 24px every ring is a 1px line whose edges fall on whole pixels (a radius ending in
 * .5 around a centre on a pixel corner), so the rings are crisp. 32px has room for a slightly heavier line.
 */
export const LAYOUTS: Record<Size, Layout> = {
  16: { radii: [2.5, 4.5, 6.5], width: 1 },
  24: { radii: [3.5, 7.5, 11.5], width: 1 },
  32: { radii: [4, 9, 14], width: 1.5 },
}

/**
 * Ring colour per icon set. One mid grey for both sets: the icon set follows the OS theme, but Chrome's own toolbar
 * theme can differ, and this grey keeps about 3.3:1 against a light (#f1f3f4) and a dark (#35363a) toolbar.
 */
const RING_GREY = [125, 131, 144] as const

export const RING_COLORS = { light: RING_GREY, dark: RING_GREY } as const

const SAMPLES = 8

/** RGBA pixels, row by row. The colour is constant and the alpha is the share of each pixel a ring covers. */
export function drawRings(size: Size, color: readonly [number, number, number]): Uint8Array {
  const { radii, width } = LAYOUTS[size]
  const centre = size / 2
  const pixels = new Uint8Array(size * size * 4)

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let covered = 0

      for (let sy = 0; sy < SAMPLES; sy += 1) {
        for (let sx = 0; sx < SAMPLES; sx += 1) {
          const distance = Math.hypot(x + (sx + 0.5) / SAMPLES - centre, y + (sy + 0.5) / SAMPLES - centre)

          if (radii.some((radius) => Math.abs(distance - radius) <= width / 2)) {
            covered += 1
          }
        }
      }

      const at = (y * size + x) * 4

      pixels.set([color[0], color[1], color[2], Math.round((covered / SAMPLES ** 2) * 255)], at)
    }
  }

  return pixels
}

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const length = Buffer.alloc(4)
  const checksum = Buffer.alloc(4)

  length.writeUInt32BE(data.length)
  checksum.writeUInt32BE(crc32(body))

  return Buffer.concat([length, body, checksum])
}

/** A non-interlaced 8-bit RGBA PNG. */
export function encodePng(size: number, pixels: Uint8Array): Buffer {
  const header = Buffer.alloc(13)

  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 6, 0, 0, 0], 8)

  const rows = Buffer.alloc(size * (size * 4 + 1))

  for (let y = 0; y < size; y += 1) {
    // Filter type 0 (none) in front of every row.
    rows.set(pixels.subarray(y * size * 4, (y + 1) * size * 4), y * (size * 4 + 1) + 1)
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ])
}

if (process.argv[1]?.endsWith('inactive-icons.ts')) {
  for (const [theme, color] of Object.entries(RING_COLORS)) {
    mkdirSync(`public/icons/${theme}`, { recursive: true })
    for (const size of [16, 24, 32] as const) {
      writeFileSync(`public/icons/${theme}/inactive-${size}.png`, encodePng(size, drawRings(size, color)))
    }
  }
}
