import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * Contrast guard for the design tokens. It reads theme.css, so the numbers checked here are the ones the browser uses.
 * Text needs 4.5:1 on every surface it can sit on. Icons, focus rings and other meaningful graphics need 3:1.
 */

const read = (url: string): string => readFileSync(fileURLToPath(url), 'utf8')
const css = [
  read(import.meta.resolve('@fluxuator/plugwright/theme.css')),
  read(new URL('./product.css', import.meta.url)),
].join('\n')
const componentCss = [
  read(import.meta.resolve('@fluxuator/plugwright/settings.css')),
  read(new URL('../options/product.css', import.meta.url)),
].join('\n')

function block(selector: string): string {
  const needle = `${selector} {`
  const blocks: string[] = []
  let from = 0

  while (true) {
    const start = css.indexOf(needle, from)

    if (start < 0) {
      break
    }
    blocks.push(css.slice(start + needle.length, css.indexOf('}', start)))
    from = start + needle.length
  }
  if (blocks.length === 0) {
    throw new Error(`selector not found: ${selector}`)
  }

  return blocks.join('\n')
}

/**
 * Resolves the tokens the browser sees for one theme. The base :root declares the semantic roles as references
 * (for example --color-active: var(--cyan)). The theme block overrides the palette on the same element, so the
 * references resolve to the theme values. Both blocks are merged before resolving, the same way the cascade does.
 */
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

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255

    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)

  return (light + 0.05) / (dark + 0.05)
}

const THEMES = {
  light: ':root',
  dark: ":root[data-theme='dark']",
} as const

/** Semantic roles used as text or as icon colour. Every one must read on each surface, at text strength. */
const ROLES = [
  '--color-active',
  '--color-inspect',
  '--color-privacy',
  '--color-copy-success',
  '--color-success',
  '--color-expiring',
  '--color-expired',
  '--color-error',
  '--color-normal',
  '--muted',
  '--fg',
]
const SURFACES = ['--panel', '--surface', '--bg']

describe.each(Object.entries(THEMES))('%s theme contrast', (_name, selector) => {
  const t = tokens(selector)

  it.each(ROLES)('%s reads as text on every surface (4.5:1)', (role) => {
    for (const surface of SURFACES) {
      const ratio = contrast(t[role.slice(2)], t[surface.slice(2)])

      expect(ratio, `${role} on ${surface}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('primary button text reads on the graphite primary (4.5:1)', () => {
    expect(contrast(t['primary-fg'], t.primary)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['neutral', 'success', 'warning', 'error'])('status badge %s text reads on its own tint (4.5:1)', (tone) => {
    expect(contrast(t[`badge-${tone}-fg`], t[`badge-${tone}-bg`])).toBeGreaterThanOrEqual(4.5)
  })

  it('source label text reads on the card panel (4.5:1)', () => {
    expect(contrast(t.muted, t.surface)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['header', 'local', 'session', 'cookie'])(
    'source pill %s icon meets 3:1 on the neutral surface',
    (source) => {
      expect(contrast(t[`source-${source}-fg`], t.panel)).toBeGreaterThanOrEqual(3)
    }
  )

  it('focus ring and the support icon meet 3:1 against the panel', () => {
    expect(contrast(t['focus-ring'], t.panel)).toBeGreaterThanOrEqual(3)
    expect(contrast(t['focus-ring'], t.bg)).toBeGreaterThanOrEqual(3)
    expect(contrast(t.pink, t.panel)).toBeGreaterThanOrEqual(3)
  })
})

describe('token discipline', () => {
  it('components use semantic roles, not raw palette names', () => {
    const raw = /var\(--(cyan|violet|pink|green|amber|red|graphite)\)/

    expect(raw.test(componentCss)).toBe(false)
  })
})
