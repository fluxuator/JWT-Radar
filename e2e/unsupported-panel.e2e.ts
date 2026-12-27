import { expect, openPanelForTab, test } from './fixtures.ts'
import { visitSite } from './helpers.ts'

const tabIdOfUrl = (extension: Parameters<typeof openPanelForTab>[0], url: string) =>
  extension.worker.evaluate(async (prefix) => {
    const tabs = await chrome.tabs.query({})

    return tabs.find((tab) => tab.url?.startsWith(prefix))?.id
  }, url)

test.describe('the DevTools panel on a page that is not HTTP or HTTPS', () => {
  test('shows the unsupported state, centred, with a 48px globe in an 80px circle, in both themes', async ({
    extension,
  }) => {
    const own = await extension.context.newPage()
    const ownUrl = `chrome-extension://${extension.id}/options.html`

    await own.goto(ownUrl)

    const panel = await openPanelForTab(extension, await tabIdOfUrl(extension, ownUrl))

    await expect(panel.getByText('Unsupported page')).toBeVisible()
    await expect(panel.getByText('Enable JWT detection')).toHaveCount(0)
    await expect(panel.getByRole('searchbox', { name: 'Filter tokens' })).toHaveCount(0)
    await expect(panel.getByRole('button', { name: 'Refresh tokens' })).toHaveCount(0)
    await expect(panel.getByText('Detected tokens (0)')).toBeVisible()

    for (const [scheme, height] of [
      ['light', 600],
      ['dark', 600],
      ['dark', 320],
    ] as const) {
      await panel.emulateMedia({ colorScheme: scheme })
      await panel.setViewportSize({ width: 900, height })
      await panel.waitForTimeout(150)

      const geometry = await panel.evaluate(() => {
        const box = (selector: string) => {
          const rect = document.querySelector(selector)?.getBoundingClientRect()

          return rect === undefined
            ? null
            : {
                x: rect.x,
                y: rect.y,
                w: rect.width,
                h: rect.height,
              }
        }

        return {
          circle: box('[data-pw=empty-visual]'),
          globe: box('[data-pw=empty-visual] svg'),
          detail: box('[class*="jr-detail--"]'),
          state: box('.empty-state'),
          page: {
            scroll: document.documentElement.scrollHeight,
            view: window.innerHeight,
          },
          button: box('.empty-state .button'),
          description: box('.empty-description'),
        }
      })

      expect(geometry.page.scroll).toBeLessThanOrEqual(geometry.page.view)
      expect(geometry.circle).toMatchObject({ w: 80, h: 80 })
      expect(geometry.globe).toMatchObject({ w: 48, h: 48 })
      expect(geometry.description?.w).toBeLessThanOrEqual(340)

      // Centred in the right panel, and never clipped by a short viewport.
      const { detail, state } = geometry

      expect(Math.abs(detail!.x + detail!.w / 2 - (state!.x + state!.w / 2))).toBeLessThan(2)
      expect(state!.y).toBeGreaterThanOrEqual(detail!.y)
      expect(state!.y + state!.h).toBeLessThanOrEqual(detail!.y + detail!.h + 1)
      if (height > 500) {
        expect(Math.abs(detail!.y + detail!.h / 2 - (state!.y + state!.h / 2))).toBeLessThan(40)
      }
      await panel.screenshot({ path: `coverage/screenshots/panel-unsupported-${scheme}-${height}.png` })
    }

    await panel.getByRole('button', { name: 'Open manual decoder' }).click()
    await expect(panel.getByRole('textbox', { name: 'Raw JWT' })).toBeVisible()
  })

  test('follows the inspected tab between a supported site and an unsupported page without reopening', async ({
    extension,
    site,
  }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const tabId = await extension.worker.evaluate(async () => (await chrome.tabs.query({ active: true }))[0]?.id)
    const panel = await openPanelForTab(extension, tabId)

    await expect(panel.getByRole('searchbox', { name: 'Filter tokens' })).toBeVisible()
    await expect(panel.getByText('Unsupported page')).toHaveCount(0)

    await page.goto(`chrome-extension://${extension.id}/options.html`)
    await expect(panel.getByText('Unsupported page')).toBeVisible({ timeout: 8000 })
    await expect(panel.getByRole('searchbox', { name: 'Filter tokens' })).toHaveCount(0)

    await page.goto(`http://localhost:${site.port}/`)
    await expect(panel.getByRole('searchbox', { name: 'Filter tokens' })).toBeVisible({ timeout: 8000 })
    await expect(panel.getByText('Unsupported page')).toHaveCount(0)
  })
})
