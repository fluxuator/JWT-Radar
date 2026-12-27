import { Page } from 'playwright/test'

import { expect, openPanel, openPopup, test } from './fixtures.ts'
import { setPrefs, shot, visitSite } from './helpers.ts'
import { expectLayout, settledLayout } from './popup-layout.ts'

/** What the user sees of the monitoring state: the radar sweep, the website status and its colour. */
async function stateOf(popup: Page) {
  return popup.evaluate(() => {
    const status = document.querySelector('.status-label')
    const probe = document.createElement('span')

    probe.style.color = 'var(--color-expiring)'
    document.body.append(probe)

    const amber = getComputedStyle(probe).color

    probe.remove()

    return {
      animated: document.querySelector('[class*="jr-token-radar--"]')?.getAttribute('data-animated'),
      status: status?.textContent,
      statusColour: status === null ? null : getComputedStyle(status).color,
      amber,
    }
  })
}

/** The list is not dimmed, blurred, hidden or disabled: no element from a card up to the body changes how it paints. */
async function expectListUntouched(popup: Page): Promise<void> {
  const problems = await popup.evaluate(() => {
    const found: string[] = []

    for (const row of document.querySelectorAll('[class*="jr-token-row--"]')) {
      for (let element: Element | null = row; element !== null; element = element.parentElement) {
        const style = getComputedStyle(element)

        if (Number(style.opacity) !== 1) {
          found.push(`opacity ${style.opacity}`)
        }
        if (style.filter !== 'none') {
          found.push(`filter ${style.filter}`)
        }
        if (style.visibility !== 'visible') {
          found.push('hidden')
        }
        if (style.pointerEvents === 'none') {
          found.push('no pointer events')
        }
        if (
          element.hasAttribute('inert') &&
          !element.matches('[class*="jr-token-remove--"], [class*="jr-token-remove--"] *')
        ) {
          found.push('inert')
        }
        if (element.getAttribute('aria-disabled') === 'true') {
          found.push('aria-disabled')
        }
      }
    }

    return [...new Set(found)]
  })

  expect(problems).toEqual([])
}

/** Pauses and resumes three times and checks, each time, that nothing moved and only the radar and the status changed. */
async function cycle(popup: Page, scenario: string, picture: { variant: string; name: string }): Promise<void> {
  const before = await settledLayout(popup)

  for (let round = 1; round <= 3; round++) {
    const monitoring = await stateOf(popup)

    expect(monitoring.animated, `${scenario}: the radar sweeps while monitoring`).toBe('true')
    expect(monitoring.status).toBe('Scanning on')

    await popup.getByRole('button', { name: /Pause scanning$/ }).click()
    await expect(popup.getByRole('button', { name: /Resume scanning$/ })).toBeVisible()
    await expect(popup.locator('.status-label')).toHaveText('Scanning off')

    const paused = await stateOf(popup)

    expect(paused.animated, `${scenario}: the radar stands still while paused`).toBe('false')
    expect(paused.statusColour, `${scenario}: Scanning off uses the amber colour`).toBe(paused.amber)
    await expectLayout(popup, before, `${scenario}: nothing moves on pause, round ${round}`)
    if (round === 1) {
      await shot(popup, picture.variant, picture.name)
    }
    await expectListUntouched(popup)

    await popup.getByRole('button', { name: /Resume scanning$/ }).click()
    await expect(popup.getByRole('button', { name: /Pause scanning$/ })).toBeVisible()
    await expect(popup.locator('.status-label')).toHaveText('Scanning on')
    await expectLayout(popup, before, `${scenario}: nothing moves on resume, round ${round}`)
  }
}

/** Removes detected tokens from the popup until `count` rows are left. */
async function reduceTo(popup: Page, count: number): Promise<void> {
  while ((await popup.locator('[class*="jr-token-row--"]').count()) > count) {
    const rows = await popup.locator('[class*="jr-token-row--"]').count()

    await popup
      .getByRole('button', { name: /^Remove detected token/ })
      .first()
      .click()
    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(rows - 1)
  }
}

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
] as const

for (const { name, colorScheme, reducedMotion } of MODES) {
  test.describe(`pause and resume in the ${name} mode`, () => {
    test('keeps the layout in place with several, one and no tokens', async ({ extension, site }) => {
      const variant = `pause-${name}`

      const url = `http://localhost:${site.port}/`
      const page = await visitSite(extension, url, '3')

      let popup = await openPopup(extension, page, { colorScheme, reducedMotion })

      await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(3)
      // The sweep runs, or with reduced motion it does not. Either way the layout below is the same.
      await expect(popup.locator('[class*="jr-token-radar-beam--"]')).toHaveCSS(
        'animation-name',
        reducedMotion === 'reduce' ? 'none' : /radar-sweep/
      )
      await cycle(popup, 'three active tokens and the expired toggle', { variant, name: '1-three-tokens-paused' })

      // Every token, expired ones included, so the list can be taken down to one token and then to none.
      await setPrefs(extension, { hideExpiredTokens: false })
      await popup.close()
      popup = await openPopup(extension, page, { colorScheme, reducedMotion })
      await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(5)
      await cycle(popup, 'five tokens, expired ones shown', { variant, name: '2-five-tokens-paused' })

      await reduceTo(popup, 1)
      await cycle(popup, 'one token', { variant, name: '3-one-token-paused' })

      await reduceTo(popup, 0)
      await expect(popup.getByText('Waiting for JWT tokens')).toBeVisible()
      await cycle(popup, 'no token', { variant, name: '4-no-token-paused' })
      await popup.close()
    })

    test('shows the paused list as the same screen, not a separate one', async ({ extension, site }) => {
      const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
      const popup = await openPopup(extension, page, { colorScheme, reducedMotion })

      await popup.getByRole('button', { name: /Pause scanning$/ }).click()
      await expect(popup.getByRole('button', { name: /Resume scanning$/ })).toBeVisible()
      await expect(popup.getByRole('heading', { name: /Detected tokens/ })).toContainText('3')
      await expect(popup.getByText('Detailed inspection in DevTools')).toBeVisible()
      await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(3)
      await popup.mouse.move(2, 2)
      await shot(popup, `pause-${name}`, '0-paused-with-tokens')
      await popup.close()
    })
  })
}

test.describe('with monitoring paused', () => {
  test('Copy, Remove and the clipboard countdown keep working', async ({ extension, site }) => {
    await setPrefs(extension, { autoClearClipboard: true, clipboardTimeoutMs: 300_000 })

    const url = `http://localhost:${site.port}/`
    const page = await visitSite(extension, url, '3')
    const popup = await openPopup(extension, page)

    await popup.getByRole('button', { name: /Pause scanning$/ }).click()
    await expect(popup.getByRole('button', { name: /Resume scanning$/ })).toBeVisible()

    await popup
      .getByRole('button', { name: /Copy token/ })
      .first()
      .click()
    await expect(popup.locator('[class*="jr-token-actions--"][class*="jr-is-expanded--"]')).toHaveCount(1)
    await expect(popup.getByText('Copied to clipboard')).toBeVisible()
    await expect(popup.getByText('Clear in')).toBeVisible()

    await popup
      .getByRole('button', { name: /^Remove detected token/, includeHidden: false })
      .last()
      .click()
    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(2)
    await popup.close()
  })

  test('the DevTools panel still lists the tokens', async ({ extension, site }) => {
    const page = await visitSite(extension, `http://localhost:${site.port}/`, '3')
    const popup = await openPopup(extension, page)

    await popup.getByRole('button', { name: /Pause scanning$/ }).click()
    await expect(popup.getByRole('button', { name: /Resume scanning$/ })).toBeVisible()

    const panel = await openPanel(extension, page)

    await expect(panel.getByRole('heading', { name: /Detected tokens \(5\)/ })).toBeVisible()
    await expect(panel.getByText('Scanning off')).toHaveCount(0)
    await panel.close()
    await popup.close()
  })

  test('a paused site records no new token, and resuming records it again', async ({ extension, site }) => {
    const url = `http://localhost:${site.port}/`
    const page = await visitSite(extension, url, '3')
    const popup = await openPopup(extension, page)

    await popup.getByRole('button', { name: /Pause scanning$/ }).click()
    await expect(popup.getByRole('button', { name: /Resume scanning$/ })).toBeVisible()
    await reduceTo(popup, 2)
    await page.reload()
    await page.waitForLoadState('load')
    await popup.waitForTimeout(800)
    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(2)

    await popup.getByRole('button', { name: /Resume scanning$/ }).click()
    await page.reload()
    await expect(popup.locator('[class*="jr-token-row--"]')).toHaveCount(3, { timeout: 10_000 })
    await popup.close()
  })
})
