import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { EXPIRY_ICON } from './chip'

/**
 * Colour vision guard. Status is never carried by colour alone: every chip also has an icon and text. This spec
 * simulates the status colours for protanopia, deuteranopia and tritanopia, and checks that the status pairs stay
 * visibly different (CIE76 delta E of at least MIN_DELTA_E). Monochromacy removes all hue, so there the spec checks
 * the non-colour cue instead: each status that can appear next to another has its own icon.
 */

const css = [
  readFileSync(fileURLToPath(import.meta.resolve('@fluxuator/plugwright/theme.css')), 'utf8'),
  readFileSync(fileURLToPath(new URL('./product.css', import.meta.url)), 'utf8'),
].join('\n')

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`)

  if (start < 0) {
    throw new Error(`selector not found: ${selector}`)
  }

  return css.slice(start + selector.length + 2, css.indexOf('}', start))
}

/** Same cascade merge as palette.spec.ts: base :root plus the theme block, with var() references resolved. */
function tokens(selector: string): Record<string, string> {
  const raw = Object.fromEntries(
    [...(block(':root') + block(selector)).matchAll(/--([a-z-]+):\s*([^;]+);/g)].map((match) => [
      match[1],
      match[2].trim(),
    ])
  )
  const resolve = (value: string, depth = 0): string => {
    const ref = /^var\(--([a-z-]+)\)$/.exec(value)

    if (!ref || depth > 5) {
      return value
    }

    return resolve(raw[ref[1]], depth + 1)
  }

  return Object.fromEntries(Object.entries(raw).map(([name, value]) => [name, resolve(value)]))
}

type Rgb = [number, number, number]

/**
 * CIE76 delta E. Around 2.3 is a just-noticeable difference; 8 is a conservative "visibly different at a glance".
 * Measured light-theme expiring vs expired under deuteranopia is about 9.9, so 10 would flag a pair that is still
 * clearly separate, and the icon and label carry the meaning in any case.
 */
const MIN_DELTA_E = 8

function toLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

function fromLinear(channel: number): number {
  const clamped = Math.min(1, Math.max(0, channel))

  return clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055
}

function parseHex(hex: string): Rgb {
  return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255) as Rgb
}

/** Machado, Oliveira and Fernandes (2009), severity 1.0, applied to linear RGB. */
const MATRICES = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
} as const

type Simulation = keyof typeof MATRICES | 'monochromacy'

function simulate(hex: string, kind: Simulation): Rgb {
  const linear = parseHex(hex).map(toLinear) as Rgb

  if (kind === 'monochromacy') {
    const y = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]

    return [fromLinear(y), fromLinear(y), fromLinear(y)]
  }

  const m = MATRICES[kind]
  const out = m.map((row) => row[0] * linear[0] + row[1] * linear[1] + row[2] * linear[2])

  return out.map(fromLinear) as Rgb
}

/** sRGB to CIE L*a*b* (D65). */
function toLab([r, g, b]: Rgb): [number, number, number] {
  const [lr, lg, lb] = [r, g, b].map(toLinear)
  const x = (0.4124 * lr + 0.3576 * lg + 0.1805 * lb) / 0.95047
  const y = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
  const z = (0.0193 * lr + 0.1192 * lg + 0.9505 * lb) / 1.08883
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)

  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

function deltaE(a: Rgb, b: Rgb): number {
  const [l1, a1, b1] = toLab(a)
  const [l2, a2, b2] = toLab(b)

  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

const THEMES = {
  light: ':root',
  dark: ":root[data-theme='dark']",
} as const

/** Status colours that can sit side by side in the popup list and the DevTools list. */
const STATUS_ROLES = ['--color-expiring', '--color-expired', '--color-normal'] as const
const DICHROMACY: Simulation[] = ['protanopia', 'deuteranopia', 'tritanopia']

describe('monochromacy: non-colour cues', () => {
  it('each expiry state that can sit beside another has its own icon', () => {
    const icons = [EXPIRY_ICON.normal, EXPIRY_ICON.expiring, EXPIRY_ICON.expired]

    expect(new Set(icons).size).toBe(icons.length)
  })
})

describe.each(Object.entries(THEMES))('%s theme under colour-vision deficiency', (_name, selector) => {
  const t = tokens(selector)

  it.each(DICHROMACY)('%s: expiring, expired and normal stay distinguishable', (kind) => {
    const pairs: [string, string][] = []

    for (let i = 0; i < STATUS_ROLES.length; i += 1) {
      for (let j = i + 1; j < STATUS_ROLES.length; j += 1) {
        pairs.push([STATUS_ROLES[i], STATUS_ROLES[j]])
      }
    }

    for (const [a, b] of pairs) {
      const colourA = simulate(t[a.slice(2)], kind)
      const colourB = simulate(t[b.slice(2)], kind)

      expect(deltaE(colourA, colourB), `${a} vs ${b} under ${kind}`).toBeGreaterThanOrEqual(MIN_DELTA_E)
    }
  })

  it.each(DICHROMACY)('%s: the Ko-fi pink stays distinct from the expired red', (kind) => {
    const pink = simulate(t.pink, kind)
    const red = simulate(t.red, kind)

    expect(deltaE(pink, red), `pink vs red under ${kind}`).toBeGreaterThanOrEqual(MIN_DELTA_E)
  })
})
