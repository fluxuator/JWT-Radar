import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { decodeRgbaPng, toHex } from '../testing/png-pixels'

const ROOT = resolve(__dirname, '../..')
const SOURCE = resolve(ROOT, 'docs/chrome-web-store/icon/jwt-radar-store-icon.svg')
const PNG = resolve(ROOT, 'public/icons/light/logo-128.png')
const STORE_BACKGROUND = '#141C28'
const LIGHTER_BACKGROUND = '#1C2638'

describe('Chrome Web Store icon', () => {
  it('has its canonical source in the repository, with the store background', () => {
    const source = readFileSync(SOURCE, 'utf8')

    expect(source).toContain(`fill="${STORE_BACKGROUND}"`)
    expect(source).not.toContain(`fill="${LIGHTER_BACKGROUND}"`)
  })

  it('ships a 128 px PNG whose background is the store colour, not the lighter one', () => {
    expect(existsSync(PNG)).toBe(true)

    const image = decodeRgbaPng(PNG)

    expect(image.width).toBe(128)
    expect(image.height).toBe(128)
    expect(toHex(image.at(8, 64))).toBe(STORE_BACKGROUND)
    expect(toHex(image.at(64, 6))).toBe(STORE_BACKGROUND)
    expect(toHex(image.at(120, 64))).toBe(STORE_BACKGROUND)
    expect(image.at(0, 0).a).toBe(0)
  })

  it('keeps the accent colours on top of the background', () => {
    const image = decodeRgbaPng(PNG)

    expect(toHex(image.at(64, 64))).toBe('#22D3EE')
  })
})
