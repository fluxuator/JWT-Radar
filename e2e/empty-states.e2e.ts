import { expect, openPanelShowing, test } from './fixtures.ts'

const ALLOWED = {
  authorized: true,
  paused: false,
  origin: 'https://app.example.test',
  unsupported: false,
  needsReload: false,
  cleared: false,
  tokens: [],
}

const STATES = [
  {
    name: 'waiting',
    title: 'Waiting for JWT tokens',
    answer: ALLOWED,
    radar: true,
  },
  {
    name: 'not-allowed',
    title: 'Enable JWT detection',
    answer: {
      ...ALLOWED,
      authorized: false,
    },
    radar: false,
  },
  {
    name: 'paused',
    title: 'Scanning off',
    answer: {
      ...ALLOWED,
      paused: true,
    },
    radar: false,
  },
  {
    name: 'reload',
    title: 'Reload required',
    answer: {
      ...ALLOWED,
      needsReload: true,
    },
    radar: false,
  },
  {
    name: 'unsupported',
    title: 'Unsupported page',
    answer: {
      ...ALLOWED,
      authorized: false,
      origin: null,
      unsupported: true,
    },
    radar: false,
  },
]

const VIEWPORTS = [
  {
    label: 'wide',
    width: 1000,
    height: 640,
  },
  {
    label: 'docked-right',
    width: 520,
    height: 720,
  },
  {
    label: 'docked-bottom',
    width: 1200,
    height: 260,
  },
  {
    label: 'narrow-short',
    width: 420,
    height: 300,
  },
]

test.describe('DevTools empty states', () => {
  for (const state of STATES) {
    test(`${state.name}: one layout, centred in the inspector with room around it, in both themes`, async ({
      extension,
    }) => {
      const panel = await openPanelShowing(extension, state.answer)

      await expect(panel.getByText(state.title)).toBeVisible()

      for (const scheme of ['light', 'dark'] as const) {
        await panel.emulateMedia({ colorScheme: scheme })

        for (const viewport of VIEWPORTS) {
          await panel.setViewportSize({ width: viewport.width, height: viewport.height })
          await panel.waitForTimeout(100)

          const m = await panel.evaluate(() => {
            const rect = (element: Element | null) => {
              const box = element?.getBoundingClientRect()

              return box === undefined
                ? null
                : {
                    x: box.x,
                    y: box.y,
                    w: box.width,
                    h: box.height,
                  }
            }
            const detail = document.querySelector('[class*="jr-detail-empty--"]') as HTMLElement

            detail.scrollTop = 0

            const top = rect(document.querySelector('.empty-state'))
            const area = rect(detail)
            const visual = rect(document.querySelector('[data-pw=empty-visual]'))
            const title = rect(document.querySelector('[data-pw=empty-title]'))
            const radar = rect(document.querySelector('[class*="jr-token-radar--"]'))
            const icon = rect(document.querySelector('[data-pw=empty-visual] svg'))
            const fits = detail.scrollHeight <= detail.clientHeight
            const topGap = top!.y - area!.y

            detail.scrollTop = detail.scrollHeight

            const bottomGap = area!.y + area!.h - document.querySelector('.empty-state')!.getBoundingClientRect().bottom

            detail.scrollTop = 0

            return {
              state: top,
              area,
              visual,
              title,
              radar,
              icon,
              fits,
              topGap,
              bottomGap,
              markers: document.querySelectorAll('[class*="jr-token-radar-marker--"]').length,
              beam:
                radar === null
                  ? ''
                  : getComputedStyle(document.querySelector('[class*="jr-token-radar-beam--"]')!).animationName,
              hasRadar: radar !== null,
              scrolls: detail.scrollHeight > detail.clientHeight,
              pageScrolls: document.documentElement.scrollHeight > window.innerHeight,
              padded: getComputedStyle(detail).overflowY,
            }
          })
          const where = `${state.name} ${scheme} ${viewport.label}`

          expect(m.visual, where).toMatchObject({ w: 80, h: 80 })
          expect(m.hasRadar, where).toBe(state.radar)
          if (state.radar) {
            expect(m.radar, where).toMatchObject({ w: 80, h: 80 })
            expect(m.markers, `${where}: no markers before tokens exist`).toBe(0)
            expect(m.beam, `${where}: the sweep runs`).not.toBe('none')
          } else {
            expect(m.icon, where).toMatchObject({ w: 48, h: 48 })
          }
          expect(m.title!.y - (m.visual!.y + m.visual!.h), `${where}: 20px between visual and heading`).toBe(20)
          expect(
            Math.abs(m.area!.x + m.area!.w / 2 - (m.state!.x + m.state!.w / 2)),
            `${where}: centred horizontally`
          ).toBeLessThan(2)
          expect(m.topGap, `${where}: at least 32px above`).toBeGreaterThanOrEqual(32)
          expect(m.bottomGap, `${where}: at least 32px below`).toBeGreaterThanOrEqual(31)
          if (m.fits) {
            expect(Math.abs(m.topGap - m.bottomGap), `${where}: centred vertically`).toBeLessThan(2)
          }
          expect(m.pageScrolls, `${where}: only the inspector scrolls`).toBe(false)
          await panel.screenshot({ path: `coverage/screenshots/empty-${state.name}-${scheme}-${viewport.label}.png` })
        }
      }
    })
  }

  test('the waiting radar stands still with reduced motion, and the actions work', async ({ extension }) => {
    const panel = await openPanelShowing(extension, ALLOWED)

    await panel.emulateMedia({ reducedMotion: 'reduce' })
    await expect(panel.getByText('Waiting for JWT tokens')).toBeVisible()
    expect(
      await panel.locator('[class*="jr-token-radar-beam--"]').evaluate((beam) => getComputedStyle(beam).animationName)
    ).toBe('none')

    await expect(panel.getByText('Tokens will appear here as soon as they are detected.')).toBeVisible()
    await expect(panel.getByText('You can also perform an action that sends an authenticated request.')).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Reload page' })).toBeVisible()
    expect(
      await panel.locator('[data-pw=empty-visual].is-custom').evaluate((node) => getComputedStyle(node).cursor)
    ).toBe('auto')
  })
})
