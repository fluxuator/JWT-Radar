import { expect, openPanel, openPopup, test } from './fixtures.ts'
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

  test('the DevTools panel puts Timestamps and History side by side and keeps the section focus ring whole', async ({
    extension,
    site,
  }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const panel = await openPanel(extension, page)

    await panel.setViewportSize({ width: 1400, height: 800 })
    await panel.getByRole('button', { name: /^History/ }).click()

    const timestamps = await panel.locator('.inspector-section', { hasText: 'Timestamps' }).boundingBox()
    const history = await panel.locator('.inspector-section', { hasText: 'History' }).boundingBox()

    expect(Math.abs((timestamps?.y ?? 0) - (history?.y ?? 99))).toBeLessThan(1)
    expect(history?.x ?? 0).toBeGreaterThan((timestamps?.x ?? 0) + (timestamps?.width ?? 0) - 1)

    await panel.getByRole('button', { name: /^History/ }).focus()
    await panel.keyboard.press('Shift+Tab')
    await panel.keyboard.press('Tab')

    const toggle = panel.getByRole('button', { name: /^History/ })
    const ring = await toggle.evaluate((el) => {
      const style = getComputedStyle(el)
      const section = el.closest('.inspector-section') as HTMLElement
      const box = el.getBoundingClientRect()
      const clip = section.getBoundingClientRect()
      const grow = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)

      return {
        visible: style.outlineStyle !== 'none',
        insideLeft: box.left - grow >= clip.left + section.clientLeft,
        insideRight: box.right + grow <= clip.right - section.clientLeft,
      }
    })

    expect(ring).toEqual({ visible: true, insideLeft: true, insideRight: true })
    await panel.locator('.inspector-pair').screenshot({ path: 'e2e/screenshots/panel-pair-focus.png' })
    await panel.close()
  })

  test('the radar draws the hidden expired tokens as still grey markers beside the coloured active ones', async ({
    extension,
    site,
  }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)

    await expect(popup.locator('.token-row')).toHaveCount(3)
    await expect(popup.locator('.token-radar-marker')).toHaveCount(5)
    await expect(popup.locator('.token-radar-marker.is-inactive')).toHaveCount(2)

    const fills = await popup
      .locator('.token-radar-marker .token-radar-core')
      .evaluateAll((cores) => cores.map((core) => getComputedStyle(core).fill))
    const grey = await popup
      .locator('.token-radar-marker.is-inactive .token-radar-core')
      .first()
      .evaluate((core) => ({
        fill: getComputedStyle(core).fill,
        animation: getComputedStyle(core).animationName,
      }))

    expect(new Set(fills).size).toBeGreaterThan(1)
    expect(grey).toEqual({ fill: 'rgb(148, 163, 184)', animation: 'none' })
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

  test('with ten tokens only the token list scrolls, in the popup and in the DevTools panel', async ({
    extension,
    site,
  }) => {
    const url = `http://localhost:${site.port}/`
    const page = await visitSite(extension, url, '3')
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const exp = Math.floor(Date.now() / 1000) + 3600
    const tokens = Array.from(
      { length: 7 },
      (_, index) => `${encode({ alg: 'none' })}.${encode({ sub: `user-${index}`, exp: exp + index })}.c2ln`
    )

    await page.evaluate((list) => list.forEach((token, index) => localStorage.setItem(`extra_${index}`, token)), tokens)
    await page.reload()
    await expect.poll(() => badgeOf(extension, url)).toBe('10')

    const popup = await openPopup(extension, page)

    await popup.setViewportSize({ width: 320, height: 600 })
    await expect(popup.locator('.token-row')).toHaveCount(10)

    const popupBoxes = await popup.evaluate(() => {
      const list = document.querySelector('.token-list') as HTMLElement

      return {
        pageScrolls: document.documentElement.scrollHeight > document.documentElement.clientHeight,
        listScrolls: list.scrollHeight > list.clientHeight,
      }
    })

    expect(popupBoxes).toEqual({ pageScrolls: false, listScrolls: true })

    const panel = await openPanel(extension, page)

    await panel.setViewportSize({ width: 900, height: 600 })
    // The panel also lists the two expired tokens of the test site.
    await expect(panel.locator('.panel-token-list > li')).toHaveCount(12)

    const before = await panel.locator('.sidebar-search').boundingBox()

    await panel.locator('.panel-token-list').evaluate((list) => list.scrollTo(0, list.scrollHeight))

    const after = await panel.locator('.sidebar-search').boundingBox()
    const panelBoxes = await panel.evaluate(() => {
      const sidebar = document.querySelector('.sidebar') as HTMLElement
      const list = document.querySelector('.panel-token-list') as HTMLElement
      const manual = document.querySelector('.manual-nav')?.getBoundingClientRect()

      return {
        sidebarScrolls: sidebar.scrollHeight > sidebar.clientHeight,
        listScrolls: list.scrollHeight > list.clientHeight,
        manualInside: manual !== undefined && manual.bottom <= sidebar.getBoundingClientRect().bottom,
      }
    })

    expect(after?.y).toBe(before?.y)
    expect(panelBoxes).toEqual({ sidebarScrolls: false, listScrolls: true, manualInside: true })
    await panel.close()
    await popup.close()
  })
})

test('a site the extension has no access to is reported as not allowed', async ({ extension, otherSite }) => {
  const page = await extension.context.newPage()

  await page.goto(`http://127.0.0.1:${otherSite.port}/`)

  const popup = await openPopup(extension, page)

  await expect(popup.getByText('Website not allowed')).toBeVisible()
  await expect(popup.locator('.token-row')).toHaveCount(0)
})
