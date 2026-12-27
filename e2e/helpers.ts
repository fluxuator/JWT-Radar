import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Locator, Page } from 'playwright/test'

import { expect, Extension, test } from './fixtures.ts'

export const SCREENSHOTS = join(import.meta.dirname, '..', 'coverage', 'screenshots')

/** Writes a screenshot to coverage/screenshots/<variant>/<name>.png and attaches it to the HTML report. */
export async function shot(page: Page | Locator, variant: string, name: string): Promise<void> {
  const path = join(SCREENSHOTS, variant, `${name}.png`)

  mkdirSync(dirname(path), { recursive: true })
  await page.screenshot({ path })
  await test.info().attach(`${variant} / ${name}`, { path, contentType: 'image/png' })
}

/** Sets preferences the same way the Settings page does: in chrome.storage.local. */
export async function setPrefs(extension: Extension, patch: Record<string, unknown>): Promise<void> {
  await extension.worker.evaluate((values) => chrome.storage.local.set(values), patch)
}

/** The toolbar badge text of the tab that shows `url`. */
export async function badgeOf(extension: Extension, url: string): Promise<string> {
  return extension.worker.evaluate(
    async (pattern) => {
      const [tab] = (await chrome.tabs.query({ url: pattern })) as (chrome.tabs.Tab | undefined)[]

      return tab?.id === undefined ? 'no tab' : chrome.action.getBadgeText({ tabId: tab.id })
    },
    `${url.split('#')[0]}*`
  )
}

/**
 * Opens a page of the site and waits until the extension has read it: the toolbar badge shows `count`. A first visit
 * can need one reload before the content script is in the page, like a real user's first visit, so it reloads once.
 */
export async function visitSite(extension: Extension, url: string, count: string): Promise<Page> {
  const page = await extension.context.newPage()

  await page.goto(url)

  try {
    await expect.poll(() => badgeOf(extension, url), { timeout: 4000 }).toBe(count)
  } catch {
    await page.reload()
    await expect.poll(() => badgeOf(extension, url), { timeout: 10_000 }).toBe(count)
  }

  return page
}
