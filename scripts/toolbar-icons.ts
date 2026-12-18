// Writes the one toolbar icon that ships as files: the manifest's default icon, which Chrome shows before the
// service worker draws anything. Every other state is drawn at run time from the same code (src/lib/toolbar-icon.ts).
//   node scripts/toolbar-icons.ts   writes public/icons/light/inactive-{16,24,32}.png
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

import { drawToolbarIcon, TOOLBAR_ICON_SIZES } from '../src/lib/toolbar-icon.ts'

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const length = Buffer.alloc(4)
  const checksum = Buffer.alloc(4)

  length.writeUInt32BE(data.length)
  checksum.writeUInt32BE(crc32(body))

  return Buffer.concat([length, body, checksum])
}

/** A non-interlaced 8-bit RGBA PNG. */
export function encodePng(size: number, pixels: Uint8Array | Uint8ClampedArray): Buffer {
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

if (process.argv[1]?.endsWith('toolbar-icons.ts')) {
  mkdirSync('public/icons/light', { recursive: true })
  for (const size of TOOLBAR_ICON_SIZES) {
    writeFileSync(
      `public/icons/light/inactive-${size}.png`,
      encodePng(size, drawToolbarIcon('inactive', 'light', size).data)
    )
  }
}
