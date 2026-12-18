import { expect, openPopup, test } from './fixtures.ts'
import { badgeOf, setPrefs, visitSite } from './helpers.ts'

test.describe('with the test site allowed', () => {
  test('the toolbar badge counts the active tokens, not the expired ones', async ({ extension, site }) => {
    const url = `http://localhost:${site.port}/`

    await visitSite(extension, url, '3')

    expect(await badgeOf(extension, url)).toBe('3')
  })

  test('the popup lists the active tokens and pins the expired toggle under the list', async ({ extension, site }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)

    await expect(popup.locator('.token-row')).toHaveCount(3)
    await expect(popup.getByRole('heading', { name: /Detected tokens/ })).toContainText('3')

    const toggle = popup.getByRole('button', { name: 'Show 2 expired tokens' })

    await expect(toggle).toBeVisible()
    expect(await popup.locator('.token-list .expired-toggle').count()).toBe(0)

    await toggle.click()
    await expect(popup.locator('.token-row')).toHaveCount(5)
    await expect(popup.getByRole('button', { name: 'Hide expired tokens' })).toBeVisible()
  })

  test('shows every source: header, local storage, session storage and cookie', async ({ extension, site }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)

    await popup.getByRole('button', { name: 'Show 2 expired tokens' }).click()

    for (const label of ['Authorization header', 'Local storage', 'Session storage', 'Cookies']) {
      await expect(popup.locator('.source-pill', { hasText: label }).first()).toBeVisible()
    }
  })

  test('removing a token takes it off the list and the badge', async ({ extension, site }) => {
    const url = `http://localhost:${site.port}/`
    const page = await visitSite(extension, url, '3')
    const popup = await openPopup(extension, page)

    await popup
      .getByRole('button', { name: /^Remove detected token/ })
      .first()
      .click()
    await expect(popup.locator('.token-row')).toHaveCount(2)
    await expect.poll(() => badgeOf(extension, url)).toBe('2')
  })

  test('copying with auto-clear on swaps the actions for the countdown and keeps the pill size', async ({
    extension,
    site,
  }) => {
    await setPrefs(extension, { autoClearClipboard: true, clipboardTimeoutMs: 300_000 })

    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)
    const pill = popup.locator('.token-actions').first()
    const card = popup.locator('.token-row').first()
    const before = { pill: await pill.boundingBox(), card: await card.boundingBox() }

    await popup
      .getByRole('button', { name: /Copy token/ })
      .first()
      .click()
    await expect(popup.locator('.token-actions.is-expanded')).toHaveCount(1)
    await expect(popup.locator('.countdown-text')).toHaveText(/^(5:00|4:59)$/)
    await popup.waitForTimeout(400)

    const after = { pill: await pill.boundingBox(), card: await card.boundingBox() }

    expect(after.pill?.width).toBe(before.pill?.width)
    expect(after.pill?.height).toBe(before.pill?.height)
    expect(after.card?.height).toBe(before.card?.height)
  })

  test('a mouse click leaves no focus ring, the keyboard shows it inside the popup', async ({ extension, site }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)
    const toggle = popup.locator('.expired-toggle')

    await toggle.click()
    expect(await toggle.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')

    await popup.keyboard.press('Shift+Tab')
    await popup.keyboard.press('Tab')

    const ring = await toggle.evaluate((el) => {
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      const grow = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)

      return { style: style.outlineStyle, left: rect.left - grow, right: rect.right + grow, width: window.innerWidth }
    })

    expect(ring.style).toBe('solid')
    expect(ring.left).toBeGreaterThanOrEqual(0)
    expect(ring.right).toBeLessThanOrEqual(ring.width)
  })
})

test('a site the extension has no access to is reported as not allowed', async ({ extension, otherSite }) => {
  const page = await extension.context.newPage()

  await page.goto(`http://127.0.0.1:${otherSite.port}/`)

  const popup = await openPopup(extension, page)

  await expect(popup.getByText('Website not allowed')).toBeVisible()
  await expect(popup.locator('.token-row')).toHaveCount(0)
})
