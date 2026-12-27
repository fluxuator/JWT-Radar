import { expect, openPanel, openPopup, test } from './fixtures.ts'
import { badgeOf, setPrefs, visitSite } from './helpers.ts'
import { compactProbe } from './popup-layout.ts'

test.describe('with the test site allowed', () => {
  test('the toolbar badge counts the active tokens, not the expired ones', async ({ extension, site }) => {
    const url = `http://localhost:${site.port}/`

    await visitSite(extension, url, '3')

    expect(await badgeOf(extension, url)).toBe('3')
  })

  test('the popup lists the active tokens and pins the expired toggle under the list', async ({ extension, site }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)

    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(3)
    await expect(popup.getByRole('heading', { name: /Detected tokens/ })).toContainText('3')

    const toggle = popup.getByRole('button', { name: 'Show 2 expired tokens' })

    await expect(toggle).toBeVisible()
    expect(await popup.locator('[class*="jr-token-list--"] [class*="jr-expired-toggle--"]').count()).toBe(0)

    await toggle.click()
    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(5)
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

    const timestamps = await panel.locator('[class*="jr-inspector-section--"]', { hasText: 'Timestamps' }).boundingBox()
    const history = await panel.locator('[class*="jr-inspector-section--"]', { hasText: 'History' }).boundingBox()

    expect(Math.abs((timestamps?.y ?? 0) - (history?.y ?? 99))).toBeLessThan(1)
    expect(history?.x ?? 0).toBeGreaterThan((timestamps?.x ?? 0) + (timestamps?.width ?? 0) - 1)

    await panel.getByRole('button', { name: /^History/ }).focus()
    await panel.keyboard.press('Shift+Tab')
    await panel.keyboard.press('Tab')

    const toggle = panel.getByRole('button', { name: /^History/ })
    const ring = await toggle.evaluate((el) => {
      const style = getComputedStyle(el)
      const section = el.closest('[class*="jr-inspector-section--"]') as HTMLElement
      const box = el.getBoundingClientRect()
      const clip = section.getBoundingClientRect()
      const grow = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)

      return {
        visible: style.outlineStyle !== 'none',
        insideLeft: box.left - grow >= clip.left + section.clientLeft,
        insideRight: box.right + grow <= clip.right - section.clientLeft,
      }
    })

    expect(ring).toEqual({
      visible: true,
      insideLeft: true,
      insideRight: true,
    })
    await panel
      .locator('[class*="jr-inspector-pair--"]')
      .screenshot({ path: 'coverage/screenshots/panel-pair-focus.png' })
    await panel.close()
  })

  test('the radar draws the hidden expired tokens as still grey markers beside the coloured active ones', async ({
    extension,
    site,
  }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)

    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(3)
    await expect(popup.locator('[class*="jr-token-radar-marker--"]')).toHaveCount(5)
    await expect(popup.locator('[class*="jr-token-radar-marker--"][class*="jr-is-inactive--"]')).toHaveCount(2)

    const fills = await popup
      .locator('[class*="jr-token-radar-marker--"] [class*="jr-token-radar-core--"]')
      .evaluateAll((cores) => cores.map((core) => getComputedStyle(core).fill))
    const grey = await popup
      .locator('[class*="jr-token-radar-marker--"][class*="jr-is-inactive--"] [class*="jr-token-radar-core--"]')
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
      await expect(popup.locator('[class*="jr-source-pill--"]', { hasText: label }).first()).toBeVisible()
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
    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(2)
    await expect.poll(() => badgeOf(extension, url)).toBe('2')
  })

  test('copying with auto-clear on swaps the actions for the countdown and keeps the pill size', async ({
    extension,
    site,
  }) => {
    await setPrefs(extension, { autoClearClipboard: true, clipboardTimeoutMs: 300_000 })

    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)
    const pill = popup.locator('[class*="jr-token-actions--"]').first()
    const card = popup.locator('[class*="jr-token-row--"]').first()
    const before = { pill: await pill.boundingBox(), card: await card.boundingBox() }

    await popup
      .getByRole('button', { name: /Copy token/ })
      .first()
      .click()
    await expect(popup.locator('[class*="jr-token-actions--"][class*="jr-is-expanded--"]')).toHaveCount(1)
    await expect(
      popup.locator('[class*="jr-token-actions--"][class*="jr-is-expanded--"] [class*="jr-token-copy-timer--"]')
    ).toHaveText(/(5:00|4:59)$/)
    await popup.waitForTimeout(400)

    const after = { pill: await pill.boundingBox(), card: await card.boundingBox() }

    expect(after.pill?.width).toBe(before.pill?.width)
    expect(after.pill?.height).toBe(before.pill?.height)
    expect(after.card?.height).toBe(before.card?.height)
  })

  test('a mouse click leaves no focus ring, the keyboard shows it inside the popup', async ({ extension, site }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)
    const toggle = popup.locator('[class*="jr-expired-toggle--"]')

    await toggle.click()
    expect(await toggle.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')

    await popup.keyboard.press('Shift+Tab')
    await popup.keyboard.press('Tab')

    const ring = await toggle.evaluate((el) => {
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      const grow = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)

      return {
        style: style.outlineStyle,
        left: rect.left - grow,
        right: rect.right + grow,
        width: window.innerWidth,
      }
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
    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(10)

    const popupBoxes = await popup.evaluate(() => {
      const list = document.querySelector('[class*="jr-token-list--"]') as HTMLElement

      return {
        pageScrolls: document.documentElement.scrollHeight > document.documentElement.clientHeight,
        listScrolls: list.scrollHeight > list.clientHeight,
      }
    })

    expect(popupBoxes).toEqual({ pageScrolls: false, listScrolls: true })

    const panel = await openPanel(extension, page)

    await panel.setViewportSize({ width: 900, height: 600 })
    // The panel also lists the two expired tokens of the test site.
    await expect(panel.locator('[class*="jr-panel-token-list--"] > li')).toHaveCount(12)

    const before = await panel.locator('[class*="jr-sidebar-search--"]').boundingBox()

    await panel.locator('[class*="jr-panel-token-list--"]').evaluate((list) => list.scrollTo(0, list.scrollHeight))

    const after = await panel.locator('[class*="jr-sidebar-search--"]').boundingBox()
    const panelBoxes = await panel.evaluate(() => {
      const sidebar = document.querySelector('[class*="jr-sidebar--"]') as HTMLElement
      const list = document.querySelector('[class*="jr-panel-token-list--"]') as HTMLElement
      const manual = document.querySelector('[class*="jr-manual-nav--"]')?.getBoundingClientRect()

      return {
        sidebarScrolls: sidebar.scrollHeight > sidebar.clientHeight,
        listScrolls: list.scrollHeight > list.clientHeight,
        manualInside: manual !== undefined && manual.bottom <= sidebar.getBoundingClientRect().bottom,
      }
    })

    expect(after?.y).toBe(before?.y)
    expect(panelBoxes).toEqual({
      sidebarScrolls: false,
      listScrolls: true,
      manualInside: true,
    })
    await panel.close()
    await popup.close()
  })

  test('every card is three single-line rows of the same height, whatever its source, name or expiry', async ({
    extension,
    site,
  }) => {
    const url = `http://localhost:${site.port}/`
    const page = await visitSite(extension, url, '3')
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const jwt = (claims: object) => `${encode({ alg: 'none' })}.${encode(claims)}.c2ln`
    const exp = Math.floor(Date.now() / 1000) + 3600

    await page.evaluate(
      ({ shared, noExp, longName, longKey }) => {
        // The same name in two storages, a name that is far too long, and a token without an exp claim.
        sessionStorage.setItem('access_token', shared)
        localStorage.setItem(longKey, longName)
        localStorage.setItem('no_exp', noExp)
      },
      {
        shared: jwt({ sub: 'shared', exp: exp + 5 }),
        noExp: jwt({ sub: 'no-exp' }),
        longName: jwt({ sub: 'long', exp: exp + 9 }),
        longKey: `very-long-storage-key-${'x'.repeat(120)}`,
      }
    )
    await page.reload()
    await expect.poll(() => badgeOf(extension, url)).toBe('6')

    const popup = await openPopup(extension, page)

    await popup.setViewportSize({ width: 320, height: 900 })
    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(6)

    const cards = await popup.evaluate(() =>
      [...document.querySelectorAll('[class*="jr-token-row--"]')].map((card) => {
        const box = (element: Element | null) => {
          const rect = element?.getBoundingClientRect()

          return rect === undefined ? null : [rect.x, rect.y, rect.width, rect.height].map(Math.round)
        }
        const lines = [...card.querySelectorAll('[class*="jr-token-main--"] > *')]
        const identifier = card.querySelector('[class*="jr-token-id--"]')

        return {
          height: Math.round(card.getBoundingClientRect().height),
          actions: box(card.querySelector('[class*="jr-token-actions--"]'))?.slice(2),
          lineCount: lines.length,
          lineHeights: lines.map((line) => Math.round(line.getBoundingClientRect().height)),
          iconX: lines.map((line) => Math.round(line.querySelector('svg')?.getBoundingClientRect().x ?? -1)),
          textX: lines.map((line) =>
            Math.round(line.querySelector('svg')?.nextElementSibling?.getBoundingClientRect().x ?? -1)
          ),
          wraps: identifier !== null && identifier.scrollHeight > identifier.clientHeight,
          named: card.querySelector('[class*="jr-token-id-fingerprint--"]') === null,
          hint: card.querySelector('[class*="jr-token-id-hint--"]')?.textContent ?? null,
          title: identifier?.getAttribute('title') ?? null,
          expiryIcon: card.querySelector('.expiry svg')?.innerHTML ?? '',
          expiryText: card.querySelector('.expiry [aria-hidden]')?.textContent ?? '',
        }
      })
    )

    expect(new Set(cards.map((card) => card.height)).size).toBe(1)
    expect(new Set(cards.map((card) => JSON.stringify(card.actions))).size).toBe(1)
    for (const card of cards) {
      expect(card.lineCount).toBe(3)
      expect(card.lineHeights).toEqual([16, 16, 16])
      expect(new Set(card.iconX).size).toBe(1)
      expect(new Set(card.textX).size).toBe(1)
      expect(card.wraps).toBe(false)
    }
    expect(cards.filter((card) => card.hint !== null)).toHaveLength(2)
    expect(cards.filter((card) => !card.named)).toHaveLength(1)
    expect(cards.find((card) => card.title?.startsWith('very-long-storage-key'))?.title).toContain('x'.repeat(120))

    const clock = cards.find((card) => card.expiryText.startsWith('Expires in'))?.expiryIcon
    const noExpiry = cards.find((card) => card.expiryText === 'No expiry')

    expect(noExpiry?.expiryIcon).toBe(clock)
    await popup.locator('[class*="jr-token-row--"]').nth(0).scrollIntoViewIfNeeded()
    await popup.screenshot({ path: 'coverage/screenshots/popup-token-cards.png' })
    await popup.close()
  })

  test('the inspector header and tabs stay put while only the content below them scrolls', async ({
    extension,
    site,
  }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const panel = await openPanel(extension, page)

    // The panel polls, so the inspector appears after the first answer. Measure only once it is there.
    await panel.locator('[class*="jr-inspector-body--"]').waitFor()

    // A short panel, so the content must scroll.
    await panel.setViewportSize({ width: 900, height: 360 })
    for (
      let opened = 0;
      opened < 6 && (await panel.getByRole('button', { expanded: false }).count()) > 0;
      opened += 1
    ) {
      await panel.getByRole('button', { expanded: false }).first().click()
    }

    const parts = () =>
      panel.evaluate(() => {
        const box = (selector: string) => {
          const rect = document.querySelector(selector)?.getBoundingClientRect()

          return rect === undefined ? null : [rect.x, rect.y, rect.width, rect.height].map(Math.round)
        }
        const body = document.querySelector('[class*="jr-inspector-body--"]') as HTMLElement
        const detail = document.querySelector('[class*="jr-detail--"]') as HTMLElement

        return {
          title: box('[class*="jr-inspector-title--"]'),
          meta: box('[class*="jr-inspector-meta--"]'),
          badges: box('[class*="jr-inspector-badges--"]'),
          tabs: box('[class*="jr-inspector-tabs--"]'),
          sidebar: box('[class*="jr-sidebar--"]'),
          search: box('[class*="jr-sidebar-search--"]'),
          footer: box('.footer'),
          bodyBox: box('[class*="jr-inspector-body--"]'),
          detailScrolls: detail.scrollHeight > detail.clientHeight,
          bodyScrolls: body.scrollHeight > body.clientHeight,
          scrollTop: Math.round(body.scrollTop),
        }
      })
    const scrollBody = async (to: 'bottom' | 'top') =>
      panel
        .locator('[class*="jr-inspector-body--"]')
        .evaluate((body, where) => body.scrollTo(0, where === 'top' ? 0 : body.scrollHeight), to)
    const fixed = (state: Awaited<ReturnType<typeof parts>>) => ({ ...state, scrollTop: 0 })

    const start = await parts()

    expect(start.bodyScrolls).toBe(true)
    expect(start.detailScrolls).toBe(false)
    // The header leaves the content room even in a short panel.
    expect(start.bodyBox?.[3]).toBeGreaterThan(150)

    await scrollBody('bottom')

    const scrolled = await parts()

    expect(scrolled.scrollTop).toBeGreaterThan(0)
    expect(fixed(scrolled)).toEqual(fixed(start))
    await panel.screenshot({ path: 'coverage/screenshots/panel-fixed-header-decoded.png' })

    // The Claims tab keeps the same header, and its own content scrolls.
    await panel.getByRole('tab', { name: 'Claims' }).click()
    await scrollBody('bottom')
    expect(fixed(await parts()).tabs).toEqual(start.tabs)
    expect(fixed(await parts()).title).toEqual(start.title)
    await panel.getByRole('tab', { name: 'Decoded' }).click()

    // Another token: its own header, in the same place.
    await panel.locator('[class*="jr-panel-token-list--"] > li').nth(1).getByRole('button').first().click()
    await scrollBody('bottom')
    expect((await parts()).tabs).toEqual(start.tabs)
    expect((await parts()).sidebar).toEqual(start.sidebar)
    expect((await parts()).footer).toEqual(start.footer)

    // The Manual decoder uses the same layout: a long payload scrolls below its heading and tabs.
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const claims = Object.fromEntries(Array.from({ length: 40 }, (_, index) => [`claim_${index}`, `value-${index}`]))

    await panel.getByRole('button', { name: 'Manual decoder' }).click()
    await panel
      .locator('textarea')
      .first()
      .fill(`${encode({ alg: 'none' })}.${encode(claims)}.c2ln`)
    await panel.getByRole('button', { name: 'Decode', exact: true }).click()
    await panel.getByRole('tab', { name: 'Claims' }).click()
    await expect(panel.locator('[class*="jr-inspector-body--"]')).toContainText('claim_39')

    const manualStart = await parts()

    await scrollBody('bottom')

    const manual = await parts()

    expect(manual.scrollTop).toBeGreaterThan(0)
    expect(fixed(manual)).toEqual(fixed(manualStart))
    expect(manual.detailScrolls).toBe(false)
    await panel.screenshot({ path: 'coverage/screenshots/panel-fixed-header-manual.png' })
    await panel.close()
  })

  test('hiding the expired tokens grows the radar back as smoothly as showing them shrinks it', async ({
    extension,
    site,
  }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page, { reducedMotion: 'no-preference' })

    await popup.setViewportSize({ width: 320, height: 900 })
    for (let removed = 0; removed < 2; removed += 1) {
      await popup.locator('[class*="jr-token-row--"]').first().hover()
      await popup.locator('.token-remove-action').first().click()
      await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(2 - removed)
    }
    await popup.getByRole('button', { name: 'Show 2 expired tokens' }).click()
    await popup.waitForTimeout(600)
    await popup.mouse.move(2, 2)
    await popup.evaluate(() => {
      const frames: {
        action: number
        actionHeight: number
        site: number
      }[] = []

      ;(window as unknown as { frames: typeof frames }).frames = frames

      const sample = () => {
        const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()

        frames.push({
          action: box('[data-pw=popup-state-action]')?.y ?? -1,
          actionHeight: box('[data-pw=popup-state-action]')?.height ?? -1,
          site: box('[class*="jr-site-status--"]')?.y ?? -1,
        })
        requestAnimationFrame(sample)
      }

      requestAnimationFrame(sample)
    })
    await popup.getByRole('button', { name: 'Hide expired tokens' }).click()
    await popup.waitForTimeout(600)

    const frames = await popup.evaluate(
      () =>
        (
          window as unknown as {
            frames: {
              action: number
              actionHeight: number
              site: number
            }[]
          }
        ).frames
    )
    const heights = frames.map((frame) => frame.actionHeight)

    expect(heights[0]).toBe(36)
    expect(heights.at(-1)).toBe(94)

    // The website row never moves, and neither the radar block nor the list jumps: a frame moves it a few pixels.
    // Chromium can place a row a few layout units (1/64 px) off for one frame: less than half a pixel is not a move.
    const sites = frames.map((frame) => frame.site)

    expect(Math.max(...sites) - Math.min(...sites)).toBeLessThan(0.5)
    for (let index = 1; index < frames.length; index += 1) {
      expect(Math.abs(frames[index].action - frames[index - 1].action)).toBeLessThan(12)
      expect(heights[index] - heights[index - 1]).toBeGreaterThanOrEqual(0)
      expect(heights[index] - heights[index - 1]).toBeLessThan(12)
    }
  })

  test('the compact layout gives the freed space to the list and moves nothing below it', async ({
    extension,
    site,
  }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page, { reducedMotion: 'no-preference' })

    await popup.setViewportSize({ width: 320, height: 900 })
    // One active token and two expired ones: a short popup, so a layout that shrinks would show.
    for (let removed = 0; removed < 2; removed += 1) {
      await popup.locator('[class*="jr-token-row--"]').first().hover()
      await popup.locator('.token-remove-action').first().click()
      await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(2 - removed)
    }
    await popup.waitForTimeout(400)

    const normal = await compactProbe(popup)

    expect(normal.devtools[3]).toBe(32)
    expect(normal.circle[2]).toBe(60)
    expect(normal.action[3]).toBe(94)
    expect(normal.label[1]).toBeGreaterThan(normal.circle[1] + normal.circle[3])
    await popup.screenshot({ path: 'coverage/screenshots/popup-compact-1-normal-light.png' })

    // The radar keeps its identity and its animation clocks through the whole change.
    await popup.evaluate(() => {
      const radar = document.querySelector('[class*="jr-token-radar--"]') as Element & { kept?: boolean }

      radar.kept = true
      ;(window as unknown as { starts: unknown }).starts = document.getAnimations().map((a) => a.startTime)
      ;(window as unknown as { frames: unknown[] }).frames = []

      const sample = () => {
        const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()

        ;(window as unknown as { frames: unknown[] }).frames.push({
          site: box('[class*="jr-site-status--"]')?.y,
          footer: box('.footer')?.y,
          app: box('#app')?.height,
        })
        requestAnimationFrame(sample)
      }

      requestAnimationFrame(sample)
    })
    await popup.getByRole('button', { name: 'Show 2 expired tokens' }).click()
    await popup.waitForTimeout(500)

    const expanded = await compactProbe(popup)
    const frames = await popup.evaluate(
      () =>
        (
          window as unknown as {
            frames: {
              site: number
              footer: number
              app: number
            }[]
          }
        ).frames
    )

    expect(frames.length).toBeGreaterThan(5)
    for (const frame of frames) {
      expect(frame).toEqual({
        site: normal.site[1],
        footer: normal.footer[1],
        app: normal.app[3],
      })
    }
    expect(expanded.devtools[3]).toBe(0)
    expect(expanded.list[3]).toBeGreaterThan(normal.list[3] + 90)
    expect(expanded.action[3]).toBe(36)
    expect(expanded.action[2]).toBe(expanded.site[2])
    expect(expanded.circle.slice(2)).toEqual([24, 24])
    expect(expanded.label[0]).toBeGreaterThan(expanded.circle[0] + 24)
    expect(
      await popup.evaluate(() => (document.querySelector('[class*="jr-token-radar--"]') as { kept?: boolean }).kept)
    ).toBe(true)
    expect(await popup.evaluate(() => document.getAnimations().map((a) => a.startTime))).toEqual(
      await popup.evaluate(() => (window as unknown as { starts: unknown }).starts)
    )
    await popup.screenshot({ path: 'coverage/screenshots/popup-compact-2-expanded-light.png' })

    // Hide again, then click fast: whatever the click count, the layout settles and the popup is free again.
    await popup.getByRole('button', { name: 'Hide expired tokens' }).click()
    await popup.waitForTimeout(500)
    expect(await compactProbe(popup)).toEqual(normal)

    for (let click = 0; click < 7; click += 1) {
      await popup.locator('[class*="jr-expired-toggle--"]').click()
    }
    await popup.waitForTimeout(600)

    const afterRapid = await compactProbe(popup)

    expect(afterRapid.devtools[3]).toBe(0)
    expect(afterRapid.site[1]).toBe(normal.site[1])
    expect(afterRapid.footer[1]).toBe(normal.footer[1])
    await popup.locator('[class*="jr-expired-toggle--"]').click()
    await popup.waitForTimeout(600)
    expect(await compactProbe(popup)).toEqual(normal)
    expect(await popup.evaluate(() => document.body.style.height)).toBe('')
    await popup.close()
  })

  test('the compact pill works paused, in the dark theme and with reduced motion', async ({ extension, site }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page, { colorScheme: 'dark', reducedMotion: 'reduce' })

    await popup.setViewportSize({ width: 320, height: 900 })
    await popup.waitForTimeout(300)

    const normal = await compactProbe(popup)

    await popup.screenshot({ path: 'coverage/screenshots/popup-compact-3-normal-dark.png' })
    await popup.getByRole('button', { name: /^Show \d+ expired tokens$/ }).click()

    // Reduced motion: the layout has changed at once, with no wait.
    const expandedProbe = await compactProbe(popup)

    expect(expandedProbe.action[3]).toBe(36)

    await popup.getByRole('button', { name: /^Pause scanning/ }).click()
    await expect(popup.getByRole('button', { name: /^Resume scanning/ })).toBeVisible()
    await expect(popup.locator('[class*="jr-token-radar--"]')).toHaveAttribute('data-animated', 'false')

    const paused = await compactProbe(popup)

    expect(paused.action.slice(2)).toEqual([296, 36])
    // Resume scanning is longer than Pause scanning, and the radar still does not move.
    expect(paused.circle).toEqual(expandedProbe.circle)
    expect(paused.site[1]).toBe(normal.site[1])
    expect(paused.footer[1]).toBe(normal.footer[1])
    await popup.screenshot({ path: 'coverage/screenshots/popup-compact-4-expanded-paused-dark.png' })
    await popup.getByRole('button', { name: 'Hide expired tokens' }).click()
    await popup.getByRole('button', { name: /^Resume scanning/ }).click()
    await popup.waitForTimeout(100)
    expect(await compactProbe(popup)).toEqual(normal)
    await popup.close()
  })
})

test('a site the extension has no access to is reported as not allowed', async ({ extension, otherSite }) => {
  const page = await extension.context.newPage()

  await page.goto(`http://127.0.0.1:${otherSite.port}/`)

  const popup = await openPopup(extension, page)

  await expect(popup.getByText('Website not allowed')).toBeVisible()
  await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(0)
})
