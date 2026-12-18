import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BrowserContext, chromium, expect, Page, test as base, Worker } from 'playwright/test'

import { startTestSite, TestSite } from './site/server.ts'
import { COVERAGE_ON, coverPages, coverServiceWorker } from './coverage.ts'
import { prepareExtension } from './extension.ts'

export interface Extension {
  context: BrowserContext
  worker: Worker
  id: string
}

interface Fixtures {
  extension: Extension
  /** The allowed test origin (http://localhost:<port>): the manifest used by the tests grants it. */
  site: TestSite
  /** The same site on 127.0.0.1, an origin the extension has no access to. */
  otherSite: TestSite
}

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures take a destructured first argument
  extension: async ({}, provide) => {
    const path = prepareExtension()
    const profile = mkdtempSync(join(tmpdir(), 'jwt-radar-e2e-'))
    // `chromium` (not the headless shell) runs extensions in the new headless mode.
    const context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      args: [
        `--disable-extensions-except=${path}`,
        `--load-extension=${path}`,
        ...(COVERAGE_ON ? ['--remote-debugging-port=0'] : []),
      ],
      viewport: { width: 1000, height: 700 },
    })
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
    const id = new URL(worker.url()).host
    const finishCoverage = COVERAGE_ON ? [await coverServiceWorker(profile), coverPages(context)] : []

    await provide({ context, worker, id })
    await Promise.all(finishCoverage.map((finish) => finish()))
    await context.close()
    rmSync(profile, { recursive: true, force: true })
  },

  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures take a destructured first argument
  site: async ({}, provide) => {
    const site = await startTestSite(0, 'localhost')

    await provide(site)
    await site.close()
  },

  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures take a destructured first argument
  otherSite: async ({}, provide) => {
    const site = await startTestSite(0, '127.0.0.1')

    await provide(site)
    await site.close()
  },
})

export { expect }

/**
 * The popup of the extension as a page. A real popup is anchored to the toolbar and reads the active tab. Here it is
 * an ordinary tab, so the one thing replaced is the tab lookup: it answers with the site's tab. Everything else, the
 * messages to the service worker, the storage and the rendering, is the real code.
 */
export async function openPopup(
  extension: Extension,
  sitePage: Page,
  options: { colorScheme?: 'light' | 'dark'; reducedMotion?: 'reduce' | 'no-preference' } = {}
): Promise<Page> {
  // The site's tab is the active one, because it was the last page opened. Chrome hides the URL of a site the
  // extension has no access to (a real popup gets it through activeTab), so the URL comes from the page itself.
  const tab = await extension.worker.evaluate(async (url) => {
    const [found] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })

    return { ...found, url }
  }, sitePage.url())

  const popup = await extension.context.newPage()

  await popup.setViewportSize({ width: 360, height: 640 })
  await popup.emulateMedia({ colorScheme: options.colorScheme ?? 'light', reducedMotion: options.reducedMotion })
  await popup.addInitScript((siteTab) => {
    chrome.tabs.query = () => Promise.resolve([siteTab])
  }, tab)
  await popup.goto(`chrome-extension://${extension.id}/popup/popup.html`)

  return popup
}
