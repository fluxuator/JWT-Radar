import { Page } from 'playwright/test'

import { expect } from './fixtures.ts'

/** Where the parts of the popup are, in CSS pixels. Pausing must not move any of them. */
export interface Layout {
  heading: number[] | null
  /** The row of the heading, the count and the clipboard result. */
  headingRow: number[] | null
  devtools: number[] | null
  list: number[] | null
  rows: number[][]
  radar: number[] | null
  site: number[] | null
  footer: number[] | null
  height: number
}

export async function layoutOf(popup: Page): Promise<Layout> {
  return popup.evaluate(() => {
    const box = (element: Element | null): number[] | null => {
      const rect = element?.getBoundingClientRect()

      return rect === undefined ? null : [rect.x, rect.y, rect.width, rect.height].map((v) => Math.round(v * 100) / 100)
    }
    const one = (selector: string) => box(document.querySelector(selector))

    return {
      heading: one('[class*="jr-section-title--"]'),
      headingRow: one('[class*="jr-section-row--"]'),
      devtools: one('[class*="jr-devtools-info--"]'),
      list: one('[class*="jr-token-list-frame--"]'),
      rows: [...document.querySelectorAll('[class*="jr-token-row--"]')].map((row) => box(row) ?? []),
      radar: one('[data-pw=popup-state-action] [data-pw=popup-state-circle]'),
      site: one('[class*="jr-site-status--"]'),
      footer: one('.footer'),
      height: document.documentElement.scrollHeight,
    }
  })
}

/** The layout once it has stopped changing: two reads 200 ms apart agree. The pointer is moved away first. */
export async function settledLayout(popup: Page): Promise<Layout> {
  await popup.mouse.move(2, 2)

  let last = await layoutOf(popup)

  for (let attempt = 0; attempt < 10; attempt++) {
    await popup.waitForTimeout(200)

    const next = await layoutOf(popup)

    if (JSON.stringify(next) === JSON.stringify(last)) {
      return next
    }
    last = next
  }

  return last
}

/** The largest coordinate difference between two layouts, or Infinity when they do not have the same parts. */
export function distance(left: Layout, right: Layout): number {
  const pairs: [number[] | null, number[] | null][] = [
    [left.heading, right.heading],
    [left.headingRow, right.headingRow],
    [left.devtools, right.devtools],
    [left.list, right.list],
    [left.radar, right.radar],
    [left.site, right.site],
    [left.footer, right.footer],
    ...left.rows.map((row, index): [number[], number[] | null] => [row, right.rows[index] ?? null]),
  ]

  if (left.rows.length !== right.rows.length || left.height !== right.height) {
    return Infinity
  }

  return Math.max(
    0,
    ...pairs.map(([a, b]) =>
      a === null || b === null
        ? a === b
          ? 0
          : Infinity
        : Math.max(...a.map((value, index) => Math.abs(value - b[index])))
    )
  )
}

/**
 * The layout equals `expected`, within 0.1 px. The sub-pixel margin covers one thing: the radar sits in a button as
 * wide as its label, and a label of another width rounds the centring by about 0.02 px. That is not a visible move.
 * The pointer is moved away first: the radar lifts and grows while it is hovered, which is the hover effect and not
 * a layout change. The check waits for that transition to end.
 */
export async function expectLayout(popup: Page, expected: Layout, message: string): Promise<void> {
  await popup.mouse.move(2, 2)
  await expect.poll(async () => distance(await layoutOf(popup), expected), { message }).toBeLessThan(0.1)
}

type Box = [number, number, number, number]

/** The boxes that the compact layout moves or must not move, in CSS pixels. */
export async function compactProbe(
  popup: Page
): Promise<Record<'app' | 'list' | 'devtools' | 'action' | 'circle' | 'label' | 'site' | 'footer', Box>> {
  return popup.evaluate(() => {
    const box = (selector: string): Box => {
      const rect = document.querySelector(selector)?.getBoundingClientRect()

      return rect === undefined ? [0, 0, 0, 0] : ([rect.x, rect.y, rect.width, rect.height].map(Math.round) as Box)
    }

    return {
      app: box('#app'),
      list: box('[class*="jr-token-list-frame--"]'),
      devtools: box('[class*="jr-devtools-info--"]'),
      action: box('[data-pw=popup-state-action]'),
      circle: box('[data-pw=popup-state-action] [data-pw=popup-state-circle]'),
      label: box('[data-pw=popup-state-action] [data-pw=popup-state-label]'),
      site: box('[class*="jr-site-status--"]'),
      footer: box('.footer'),
    }
  })
}
