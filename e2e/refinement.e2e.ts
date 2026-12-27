import { Page } from 'playwright/test'

import { expect, openPopup, test } from './fixtures.ts'
import { setPrefs, shot, visitSite } from './helpers.ts'
import { expectLayout, settledLayout } from './popup-layout.ts'

// The key the background writes the result of a clipboard cleanup under (CLEANUP_RESULT_KEY in the source).
const CLEANUP_RESULT_KEY = 'clipboard:cleanup-result'

/** The result line at the right end of the "Detected tokens" row. */
const feedbackOf = (popup: Page) => popup.locator('[class*="jr-section-row--"] [class*="jr-clipboard-feedback--"]')

/** The boxes of the heading, the result line and the popup, to prove that nothing overlaps, wraps or scrolls. */
async function rowGeometry(popup: Page) {
  return popup.evaluate(() => {
    const rect = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()
    const heading = rect('[class*="jr-section-title--"]')
    const message = document.querySelector('[class*="jr-clipboard-feedback--"] > span')
    const line = message?.getBoundingClientRect()

    return {
      headingRight: heading?.right ?? 0,
      messageLeft: line?.left ?? null,
      messageHeight: line?.height ?? null,
      messageWraps: message === null ? false : message.scrollWidth > message.clientWidth,
      rowHeight: rect('[class*="jr-section-row--"]')?.height ?? 0,
      popupOverflows: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }
  })
}

// The one-time tip about Auto-clear shows after the first copy and adds a block under the radar. It is not the clipboard
// result, so the feedback tests mark it as seen.
const hintSeen = { clipboardHintSeen: true }

test.describe('clipboard feedback in the heading row', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`appears, fits and fades without moving anything (${colorScheme})`, async ({ extension, site }) => {
      await setPrefs(extension, hintSeen)

      const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
      const popup = await openPopup(extension, page, { colorScheme })
      const copyButton = popup.getByRole('button', { name: /Copy token/ }).first()

      // A popup that has not rendered yet is "settled" too: wait for the rows before the layout is measured.
      await expect(copyButton).toBeVisible()

      const before = await settledLayout(popup)

      await copyButton.click()
      await expect(feedbackOf(popup)).toHaveText('Copied to clipboard')

      const geometry = await rowGeometry(popup)

      await expectLayout(popup, before, 'Copied to clipboard appears')

      expect(geometry.messageLeft, 'the message starts after the heading and the count').toBeGreaterThan(
        geometry.headingRight
      )
      expect(geometry.messageHeight).toBe(16)
      expect(geometry.messageWraps).toBe(false)
      expect(geometry.rowHeight).toBe(before.headingRow?.[3])
      expect(geometry.popupOverflows).toBe(false)
      await popup.mouse.move(2, 2)
      await shot(popup, `feedback-${colorScheme}`, 'copied')

      // It leaves on its own after about two seconds, and the row stays as it was.
      await expect(feedbackOf(popup)).toHaveText('', { timeout: 4000 })
      await expectLayout(popup, before, 'Copied to clipboard has faded')
      await popup.close()
    })
  }

  test('a failed copy shows the error, fits in the row and never says Copied', async ({ extension, site }) => {
    await setPrefs(extension, hintSeen)

    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page, { fixedFont: true })
    const before = await settledLayout(popup)

    await popup.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('denied'))
    })
    await popup
      .getByRole('button', { name: /Copy token/ })
      .first()
      .click()
    await expect(feedbackOf(popup)).toHaveText('Could not copy. Try again.')
    await expect(popup.getByText('Copied to clipboard')).toHaveCount(0)

    const geometry = await rowGeometry(popup)

    await expectLayout(popup, before, 'the error appears')

    expect(geometry.messageLeft).toBeGreaterThan(geometry.headingRight)
    expect(geometry.messageWraps).toBe(false)
    expect(geometry.popupOverflows).toBe(false)
    await popup.close()
  })

  test('a finished clipboard cleanup says Clipboard cleared, then the card returns to Copy and Remove', async ({
    extension,
    site,
  }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)
    const before = await settledLayout(popup)
    const fingerprint = await popup.locator('[class*="jr-token-row--"]').first().getAttribute('data-fingerprint')

    // The service worker writes this result after it really cleared the clipboard. The unit tests cover the cleanup
    // itself, and this checks what the popup shows when the result arrives.
    await extension.worker.evaluate(
      ([key, value]) => chrome.storage.session.set({ [key as string]: value }),
      [
        CLEANUP_RESULT_KEY,
        {
          fingerprint,
          origin: 'detected',
          clearedAt: Date.now(),
        },
      ]
    )
    await expect(feedbackOf(popup)).toHaveText('Clipboard cleared')
    await expectLayout(popup, before, 'Clipboard cleared appears')
    await popup.mouse.move(2, 2)
    await shot(popup, 'feedback-light', 'cleared')

    await expect(feedbackOf(popup)).toHaveText('', { timeout: 4000 })
    await expect(popup.locator('[class*="jr-token-actions--"][class*="jr-is-expanded--"]')).toHaveCount(0)
    await expect(popup.getByRole('button', { name: /^Remove detected token/ })).toHaveCount(3)
    await expectLayout(popup, before, 'Clipboard cleared has faded')
    await popup.close()
  })

  test('copying with auto-clear keeps the pill size and the heading row', async ({ extension, site }) => {
    await setPrefs(extension, { autoClearClipboard: true, clipboardTimeoutMs: 300_000 })

    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)
    const before = await settledLayout(popup)
    const pill = popup.locator('[class*="jr-token-actions--"]').first()
    const pillBefore = await pill.boundingBox()

    await popup
      .getByRole('button', { name: /Copy token/ })
      .first()
      .click()
    await expect(popup.locator('[class*="jr-token-actions--"][class*="jr-is-expanded--"]')).toHaveCount(1)
    await expect(feedbackOf(popup)).toHaveText('Copied to clipboard')
    await expect(popup.getByText('Clear in')).toBeVisible()
    await expectLayout(popup, before, 'the countdown and the message appear together')
    expect(await pill.boundingBox()).toEqual(pillBefore)
    await popup.close()
  })
})

test.describe('the DevTools information block', () => {
  for (const platform of ['mac', 'other'] as const) {
    test(`is one line, with the shortcut right after the text (${platform})`, async ({ extension, site }) => {
      const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
      const popup = await openPopup(extension, page, { platform, fixedFont: true })
      const block = popup.locator('[class*="jr-devtools-info--"]')

      await expect(block).toBeVisible()
      await expect(popup.locator('[class*="jr-devtools-keycap--"]')).toHaveText(
        platform === 'mac' ? '⌥⌘I' : 'Ctrl+Shift+I'
      )
      await expect(block).toHaveAttribute('title', 'Open DevTools and select the JWT Radar panel.')

      const facts = await popup.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()
        const info = document.querySelector('[class*="jr-devtools-info--"]')
        const style = info === null ? null : getComputedStyle(info)
        const text = document.querySelector('[class*="jr-devtools-info-text--"]')
        const icon = document.querySelector('.devtools-info-icon')
        const site = document.querySelector('[class*="jr-site-status--"]')
        const frame = box('[class*="jr-token-row--"]')
        const infoBox = box('[class*="jr-devtools-info--"]')
        const keycap = box('[class*="jr-devtools-keycap--"]')
        const label = box('[class*="jr-devtools-info-text--"]')

        return {
          height: infoBox?.height,
          x: infoBox?.x,
          width: infoBox?.width,
          frameX: frame?.x,
          frameWidth: frame?.width,
          clipped: info === null ? true : info.scrollWidth > info.clientWidth,
          textCut: text === null ? true : text.scrollWidth > text.clientWidth,
          gap: keycap && label ? keycap.left - label.right : null,
          keycapToEdge: keycap && infoBox ? infoBox.right - keycap.right : null,
          background: style?.backgroundColor,
          siteBackground: site === null ? null : getComputedStyle(site).backgroundColor,
          paddingY: style?.paddingTop,
          paddingX: style?.paddingLeft,
          textColour: text === null ? null : getComputedStyle(text).color,
          blockColour: style?.color,
          iconColour: icon === null ? null : getComputedStyle(icon).color,
          fontSize: text === null ? null : getComputedStyle(text).fontSize,
        }
      })

      expect(facts.height, 'one line: 8px padding, a 16px line, 8px padding').toBe(32)
      expect(facts.clipped).toBe(false)
      expect(facts.x, 'aligned with the token cards').toBe(facts.frameX)
      expect(facts.width).toBe(facts.frameWidth)
      expect(facts.gap, 'the shortcut follows the text at a small gap').toBe(6)
      expect(
        facts.keycapToEdge,
        'it stays inside the padding, and is not pushed to the far edge'
      ).toBeGreaterThanOrEqual(10)
      expect(facts.textCut, 'the text is whole').toBe(false)
      expect(facts.background, 'the same neutral surface as the website row').toBe(facts.siteBackground)
      expect(facts.paddingY).toBe('8px')
      expect(facts.paddingX).toBe('10px')
      expect(facts.textColour, 'the text is neutral, not violet').toBe(facts.blockColour)
      expect(facts.iconColour, 'only the icon is violet').not.toBe(facts.blockColour)
      expect(parseFloat(facts.fontSize ?? '0')).toBeGreaterThanOrEqual(12)
      await popup.mouse.move(2, 2)
      await shot(popup, `devtools-${platform}`, 'devtools-block')
      await popup.close()
    })
  }
})

test.describe('the website status block', () => {
  test('keeps its hostname cut with an ellipsis and its status whole for a long host', async ({ extension }) => {
    const host = 'a-very-long-subdomain.of-some-internal-environment.krokodil-uat.train-dev.example.test'

    await extension.context.route(`http://${host}/**`, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>long</title>' })
    )

    const page = await extension.context.newPage()

    await page.goto(`http://${host}/`)

    const popup = await openPopup(extension, page)

    await expect(popup.locator('[class*="jr-site-host-name--"]')).toBeVisible()

    const facts = await popup.evaluate(() => {
      const name = document.querySelector('[class*="jr-site-host-name--"]')
      const status = document.querySelector('.status-label')
      const bar = document.querySelector('[class*="jr-site-status--"]')

      return {
        cut: name === null ? false : name.scrollWidth > name.clientWidth,
        title: name?.getAttribute('title'),
        statusWide: status?.scrollWidth === status?.clientWidth,
        statusHeight: status?.getBoundingClientRect().height,
        insideBar:
          status !== null && bar !== null && status.getBoundingClientRect().right <= bar.getBoundingClientRect().right,
        overflows: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })

    await shot(popup, 'long-host', 'not-allowed')
    expect(facts.cut, `the hostname is cut: ${JSON.stringify(facts)}`).toBe(true)
    expect(facts.title, 'the full hostname is the tooltip').toBe(host)
    expect(facts.statusWide).toBe(true)
    expect(facts.insideBar).toBe(true)
    expect(facts.statusHeight, 'the status is one line').toBeLessThan(20)
    expect(facts.overflows).toBe(false)
    await shot(popup, 'long-host', 'not-allowed')
    await popup.close()
  })
})

test.describe('the radar action', () => {
  for (const paused of [false, true]) {
    test(`shows its action on hover and keyboard focus, and keeps its label (${paused ? 'scanning off' : 'scanning on'})`, async ({
      extension,
      site,
    }) => {
      const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
      const popup = await openPopup(extension, page)
      const name = paused ? 'Resume scanning' : 'Pause scanning'
      const glyph = paused ? '[data-pw=popup-state-overlay-play]' : '[data-pw=popup-state-overlay-pause]'

      if (paused) {
        await popup.getByRole('button', { name: 'Pause scanning' }).click()
      }

      const radar = popup.getByRole('button', { name })

      await expect(radar).toBeVisible()
      await expect(popup.locator(glyph)).toHaveCount(1)
      await popup.mouse.move(2, 2)
      await expect(popup.locator('[data-pw=popup-state-overlay]')).toHaveCSS('opacity', '0')

      await radar.hover()
      await expect(popup.locator('[data-pw=popup-state-overlay]')).toHaveCSS('opacity', '1')
      await expect(radar.locator('[data-pw=popup-state-label-text]')).toBeVisible()
      await shot(popup, 'radar-states', `${paused ? 'off' : 'on'}-hover`)

      await radar.dispatchEvent('pointerdown')
      await popup.mouse.move(2, 2)

      for (let presses = 0; presses < 40; presses++) {
        if (await radar.evaluate((element) => element === document.activeElement)) {
          break
        }
        await popup.keyboard.press('Tab')
      }
      // The radar can already hold focus (after the click that paused), so the loop above pressed no Tab and the
      // pointer modality would still hide the focus state. Leave the radar and come back with the keyboard.
      await popup.keyboard.press('Tab')
      await popup.keyboard.press('Shift+Tab')
      await expect(radar).toBeFocused()
      await expect(popup.locator('[data-pw=popup-state-overlay]')).toHaveCSS('opacity', '1')
      await expect(radar.locator('[data-pw=popup-state-label-text]')).toBeVisible()
      await shot(popup, 'radar-states', `${paused ? 'off' : 'on'}-focus`)

      // Enter and Space both work: it is a real button.
      await popup.keyboard.press('Enter')
      await expect(popup.getByRole('button', { name: paused ? 'Pause scanning' : 'Resume scanning' })).toBeVisible()
      await popup.close()
    })
  }
})

test.describe('the four reference screenshots', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`scanning on and off in the ${colorScheme} theme`, async ({ extension, site }) => {
      const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
      const popup = await openPopup(extension, page, { colorScheme })

      await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(3)
      await popup.mouse.move(2, 2)
      await settledLayout(popup)
      await shot(popup, 'reference', `${colorScheme}-scanning-on`)

      await popup.getByRole('button', { name: 'Pause scanning' }).click()
      await expect(popup.getByRole('button', { name: 'Resume scanning' })).toBeVisible()
      await popup.mouse.move(2, 2)
      await settledLayout(popup)
      await shot(popup, 'reference', `${colorScheme}-scanning-off`)
      await popup.close()
    })
  }
})
