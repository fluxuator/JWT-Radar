import { expect, openPopup, test } from './fixtures.ts'
import { setPrefs, shot, visitSite } from './helpers.ts'

/**
 * A walk through the popup and the Settings page in every display mode. Each step saves a screenshot to
 * coverage/screenshots/<mode>/ and attaches it to the HTML report (`pnpm e2e:report`). The checks inside are the
 * geometry that must hold in every mode, so a screenshot is never the only evidence.
 */
const MODES = [
  {
    name: 'light',
    colorScheme: 'light',
    reducedMotion: 'no-preference',
  },
  {
    name: 'dark',
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
  },
  {
    name: 'light-reduced-motion',
    colorScheme: 'light',
    reducedMotion: 'reduce',
  },
  {
    name: 'dark-reduced-motion',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  },
] as const

for (const mode of MODES) {
  test(`popup screens in ${mode.name} mode`, async ({ extension, site, otherSite }) => {
    const { colorScheme, reducedMotion } = mode
    const siteUrl = `http://localhost:${site.port}/`
    const page = await visitSite(extension, siteUrl, '3')
    const open = () => openPopup(extension, page, { colorScheme, reducedMotion })

    await test.step('detected tokens, expired hidden', async () => {
      const popup = await open()

      await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(3)
      await shot(popup, mode.name, '01-tokens')

      await test.step('hover Copy, then Remove', async () => {
        await popup.locator('[class*="jr-token-copy--"]').first().hover()
        await shot(popup, mode.name, '02-hover-copy')
        await popup.locator('[class*="jr-token-actions--"] [class*="jr-token-remove--"]').first().hover()
        await shot(popup, mode.name, '03-hover-remove')
        await popup.mouse.move(2, 2)
      })

      await test.step('keyboard focus on Copy, Remove and the expired toggle', async () => {
        await popup.keyboard.press('Tab')
        await popup.keyboard.press('Tab')
        await popup.keyboard.press('Tab')
        await shot(popup, mode.name, '04-focus-copy')
        await popup.keyboard.press('Tab')
        await shot(popup, mode.name, '05-focus-remove')

        for (
          let i = 0;
          i < 12 &&
          !(await popup.locator('[class*="jr-expired-toggle--"]').evaluate((el) => el === document.activeElement));
          i++
        ) {
          await popup.keyboard.press('Tab')
        }

        await shot(popup, mode.name, '06-focus-expired-toggle')
      })

      await test.step('expired tokens shown', async () => {
        await popup.locator('[class*="jr-expired-toggle--"]').click()
        await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(5)
        await popup.mouse.move(2, 2)
        await shot(popup, mode.name, '07-tokens-with-expired')
      })

      await popup.close()
    })

    await test.step('copy with auto-clear: the countdown pill', async () => {
      await setPrefs(extension, { autoClearClipboard: true, clipboardTimeoutMs: 300_000 })

      const popup = await open()

      await popup
        .getByRole('button', { name: /Copy token/ })
        .first()
        .click()
      await expect(popup.locator('[class*="jr-token-actions--"][class*="jr-is-expanded--"]')).toHaveCount(1)
      await popup.waitForTimeout(450)
      await popup.mouse.move(2, 2)
      await shot(popup, mode.name, '08-copy-countdown')
      await popup.close()
    })

    await test.step('paused site', async () => {
      const popup = await open()

      await popup.getByRole('button', { name: 'Pause scanning' }).click()
      await expect(popup.getByRole('button', { name: 'Resume scanning' })).toBeVisible()
      await popup.mouse.move(2, 2)
      await shot(popup, mode.name, '09-paused')
      await popup.getByRole('button', { name: 'Resume scanning' }).click()
      await popup.close()
    })

    await test.step('a site that is not allowed', async () => {
      const other = await extension.context.newPage()

      await other.goto(`http://127.0.0.1:${otherSite.port}/`)

      const popup = await openPopup(extension, other, { colorScheme, reducedMotion })

      await expect(popup.getByText('Website not allowed')).toBeVisible()
      await expect(
        popup.getByText('JWT Radar detects tokens only on websites you allow. All processing stays in your browser.')
      ).toBeVisible()
      await shot(popup, mode.name, '10-not-allowed')
      await popup.close()
    })

    await test.step('a page the extension cannot read', async () => {
      const blank = await extension.context.newPage()

      await blank.goto('about:blank')

      const popup = await openPopup(extension, blank, { colorScheme, reducedMotion })

      await expect(popup.getByText('Unsupported page')).toBeVisible()
      await expect(popup.getByText('Open an HTTP or HTTPS website.')).toBeVisible()
      await shot(popup, mode.name, '10b-unsupported')
      await popup.close()
    })

    await test.step('Settings page', async () => {
      const settings = await extension.context.newPage()

      await settings.setViewportSize({ width: 900, height: 900 })
      await settings.emulateMedia({ colorScheme, reducedMotion })
      await settings.goto(`chrome-extension://${extension.id}/options.html`)
      await expect(settings.getByRole('heading', { level: 1 })).toBeVisible()
      await shot(settings, mode.name, '11-settings')
    })
  })
}
