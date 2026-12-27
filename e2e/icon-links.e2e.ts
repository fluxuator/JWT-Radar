import { Locator } from 'playwright/test'

import { expect, openPopup, test } from './fixtures.ts'
import { shot, visitSite } from './helpers.ts'

/** The state after allowing a site and before reloading it: the one popup state with both related hosts links. */
const WAITING = {
  authorized: true,
  paused: false,
  origin: 'https://app.example.test',
  unsupported: false,
  needsReload: true,
  cleared: false,
  tokens: [],
}

// Only the built extension has hashed class names, so unit tests cannot see a link that misses its icon layout.
for (const colorScheme of ['light', 'dark'] as const) {
  test(`related hosts links align icon and text (${colorScheme})`, async ({ extension, site }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page, { colorScheme })

    await popup.addInitScript((fixed) => {
      const runtime = chrome.runtime as unknown as { sendMessage: (message: { type: string }) => Promise<unknown> }
      const original = runtime.sendMessage.bind(runtime)

      runtime.sendMessage = (message) => (message.type === 'list-tokens' ? Promise.resolve(fixed) : original(message))
    }, WAITING)
    await popup.reload()

    const links = ['How to find related hosts', 'Manage related hosts']
    const boxes = []

    for (const name of links) {
      boxes.push(
        await popup.getByRole('button', { name }).evaluate((button) => {
          const icon = button.querySelector('svg')!.getBoundingClientRect()
          const range = document.createRange()

          range.selectNodeContents(button.lastChild!)

          const text = range.getBoundingClientRect()

          return {
            left: icon.left,
            width: icon.width,
            height: icon.height,
            gap: text.left - icon.right,
            offset: icon.top + icon.height / 2 - (text.top + text.height / 2),
          }
        })
      )
    }

    await shot(popup, `links-${colorScheme}`, 'waiting')

    const title = await popup.getByText('No tokens after reloading?').boundingBox()

    for (const box of boxes) {
      expect(box.width).toBe(12)
      expect(box.height).toBe(12)
      expect(box.gap).toBeCloseTo(4, 1)
      expect(Math.abs(box.offset)).toBeLessThanOrEqual(0.5)
      expect(box.left).toBeCloseTo(title!.x, 1)
    }

    // The site row under the links: both of its icons keep the same 4px gap.
    const gaps = await popup.locator('[class*="jr-site-status--"] svg').evaluateAll((icons) =>
      icons.map((icon) => {
        const range = document.createRange()

        range.selectNodeContents(icon.parentElement!.lastChild!)

        return range.getBoundingClientRect().left - icon.getBoundingClientRect().right
      })
    )

    expect(gaps).toHaveLength(2)

    for (const gap of gaps) {
      expect(gap).toBeCloseTo(4, 1)
    }
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`Settings links align icon and text in every state (${colorScheme})`, async ({ extension, site }) => {
    await visitSite(extension, `http://localhost:${site.port}/`, '3')

    const settings = await extension.context.newPage()

    await settings.emulateMedia({ colorScheme })
    await settings.goto(`chrome-extension://${extension.id}/options.html`)

    // Clear detected tokens has something to clear, Clear copied token does not: one enabled and one disabled link.
    const enabled = settings.getByRole('button', { name: 'Clear detected tokens now' })
    const disabled = settings.getByRole('button', { name: 'Clear copied token now' })
    const configure = settings.getByRole('button', { name: 'Configure shortcuts' })

    await expect(enabled).toBeEnabled()
    await expect(disabled).toBeDisabled()

    const privacyOffset = await settings.locator('.support-privacy').evaluate((note) => {
      const icon = note.querySelector('svg')!.getBoundingClientRect()
      const range = document.createRange()

      range.selectNodeContents(note.querySelector('span')!)

      const firstLine = range.getClientRects()[0]

      return Math.abs(icon.top + icon.height / 2 - (firstLine.top + firstLine.height / 2))
    })

    expect(privacyOffset).toBeLessThanOrEqual(0.5)

    const card = settings.locator('section.card', { has: configure })
    const geometry = (link: Locator) =>
      link.evaluate((button) => {
        const icon = button.querySelector('svg')!.getBoundingClientRect()
        const range = document.createRange()

        range.selectNodeContents([...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE)!)

        const text = range.getBoundingClientRect()

        return {
          gap: Math.max(text.left - icon.right, icon.left - text.right),
          offset: icon.top + icon.height / 2 - (text.top + text.height / 2),
          // A flex box underlines its text only, never the icon or the gap. An inline box would underline all of it.
          display: getComputedStyle(button).display,
        }
      })
    const check = async (link: Locator) => {
      const box = await geometry(link)

      expect(box.gap).toBeCloseTo(4, 1)
      expect(Math.abs(box.offset)).toBeLessThanOrEqual(0.5)
      expect(box.display).toMatch(/flex$/)
    }

    for (const link of [enabled, disabled, configure]) {
      await check(link)
    }
    await shot(card, `links-${colorScheme}`, 'settings-normal')

    for (const [name, link] of [
      ['clear', enabled],
      ['configure', configure],
    ] as const) {
      await link.hover()
      await check(link)
      await shot(card, `links-${colorScheme}`, `settings-hover-${name}`)
      await settings.mouse.move(0, 0)

      // Tab away and back, so the browser draws the keyboard focus ring.
      await link.focus()
      await settings.keyboard.press('Shift+Tab')
      await settings.keyboard.press('Tab')
      await expect(link).toBeFocused()
      await check(link)
      await shot(card, `links-${colorScheme}`, `settings-focus-${name}`)
      await link.blur()
    }
  })
}

test('the privacy note icon sits on the centre of its first line', async ({ extension }) => {
  const settings = await extension.context.newPage()

  await settings.goto(`chrome-extension://${extension.id}/options.html`)

  const offset = await settings.locator('.support-privacy').evaluate((note) => {
    const icon = note.querySelector('svg')!.getBoundingClientRect()
    const range = document.createRange()

    range.selectNodeContents(note.querySelector('svg')!.nextSibling!)

    const line = range.getClientRects()[0]

    return icon.top + icon.height / 2 - (line.top + line.height / 2)
  })

  expect(Math.abs(offset)).toBeLessThanOrEqual(0.5)
})
