import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { Page } from 'playwright/test'

import { drawToolbarIcon, TOOLBAR_ICON_SIZES, ToolbarIconState, ToolbarIconTheme } from '../src/lib/toolbar-icon.ts'

import { expect, Extension, openPopup, test } from './fixtures.ts'
import { SCREENSHOTS, visitSite } from './helpers.ts'

/** What the service worker handed to chrome.action.setIcon for a tab, newest last. Pixels are plain numbers. */
interface RecordedIcon {
  calls: number
  sizes: Record<
    string,
    {
      width: number
      height: number
      data: number[]
    }
  >
}

/** Wraps setIcon in the service worker, so the test sees the icons Chrome would draw in the toolbar. */
async function recordIcons(extension: Extension): Promise<void> {
  await extension.worker.evaluate(() => {
    const store: Record<number, RecordedIcon> = {}
    const original = chrome.action.setIcon.bind(chrome.action)

    Object.assign(globalThis, { recordedIcons: store })
    chrome.action.setIcon = (details: chrome.action.TabIconDetails) => {
      const images = details.imageData as Record<string, ImageData> | undefined
      const tabId = details.tabId ?? undefined

      if (images !== undefined && tabId !== undefined) {
        store[tabId] = {
          calls: (tabId in store ? store[tabId].calls : 0) + 1,
          sizes: Object.fromEntries(
            Object.entries(images).map(([size, image]) => [
              size,
              {
                width: image.width,
                height: image.height,
                data: Array.from(image.data),
              },
            ])
          ),
        }
      }

      return original(details)
    }
  })
}

/** Chrome hides the URL of a tab the extension cannot read, so the tab is found as the active one. */
async function tabIdOf(extension: Extension, page: Page): Promise<number> {
  await page.bringToFront()

  return extension.worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })

    return tab.id ?? -1
  })
}

async function recordedFor(extension: Extension, tabId: number): Promise<RecordedIcon | undefined> {
  return extension.worker.evaluate(
    (id) => (globalThis as unknown as { recordedIcons: Record<number, RecordedIcon> }).recordedIcons[id],
    tabId
  )
}

/** True when the last icon of the tab is exactly the drawing of this state in either icon set. */
async function showsState(extension: Extension, tabId: number, state: ToolbarIconState): Promise<boolean> {
  const recorded = await recordedFor(extension, tabId)

  if (recorded === undefined) {
    return false
  }

  return (['light', 'dark'] as const).some((theme) =>
    TOOLBAR_ICON_SIZES.every(
      (size) => recorded.sizes[size].data.join() === Array.from(drawToolbarIcon(state, theme, size).data).join()
    )
  )
}

test.describe('the toolbar icon in the service worker', () => {
  test('is drawn for every kind of tab, on a transparent background', async ({ extension, site, otherSite }) => {
    await recordIcons(extension)

    const blocked = await extension.context.newPage()

    await blocked.goto(`http://127.0.0.1:${otherSite.port}/`)

    const blockedId = await tabIdOf(extension, blocked)

    await expect.poll(() => showsState(extension, blockedId, 'inactive')).toBe(true)

    const recorded = await recordedFor(extension, blockedId)

    for (const size of TOOLBAR_ICON_SIZES) {
      const image = recorded?.sizes[size]

      expect(image?.width).toBe(size)
      expect(image?.height).toBe(size)
      // Corner pixels: alpha 0 means there is no square behind the radar.
      expect(image?.data[3]).toBe(0)
    }

    const url = `http://localhost:${site.port}/`
    const page = await visitSite(extension, url, '3')
    const tabId = await tabIdOf(extension, page)

    // The sweep draws one frame after another, then the resting radar with its markers stays.
    await expect.poll(() => showsState(extension, tabId, 'active'), { timeout: 8000 }).toBe(true)
    expect((await recordedFor(extension, tabId))?.calls).toBeGreaterThan(10)

    const popup = await openPopup(extension, page)

    await popup.getByRole('button', { name: /^Pause scanning/ }).click()
    await expect.poll(() => showsState(extension, tabId, 'paused')).toBe(true)

    await popup.getByRole('button', { name: /^Resume scanning/ }).click()
    await expect.poll(() => showsState(extension, tabId, 'active'), { timeout: 8000 }).toBe(true)

    const own = await extension.context.newPage()

    await own.goto(`chrome-extension://${extension.id}/options.html`)

    const ownId = await tabIdOf(extension, own)

    await expect.poll(() => showsState(extension, ownId, 'unsupported')).toBe(true)
  })
})

const STATES: { state: ToolbarIconState; label: string }[] = [
  { state: 'inactive', label: 'Website not allowed' },
  { state: 'waiting', label: 'Waiting for tokens' },
  { state: 'active', label: 'Tokens detected' },
  { state: 'paused', label: 'Scanning off' },
  { state: 'copied', label: 'Token copied' },
  { state: 'expired', label: 'Expired tokens' },
  { state: 'unsupported', label: 'Unsupported page' },
]

const TOOLBARS: {
  name: string
  background: string
  theme: ToolbarIconTheme
}[] = [
  {
    name: 'Light gray toolbar',
    background: '#f1f3f4',
    theme: 'light',
  },
  {
    name: 'White toolbar',
    background: '#ffffff',
    theme: 'light',
  },
  {
    name: 'Dark gray toolbar',
    background: '#35363a',
    theme: 'dark',
  },
  {
    name: 'Near-black toolbar',
    background: '#1f1f1f',
    theme: 'dark',
  },
  {
    name: 'Dark gray, light set',
    background: '#35363a',
    theme: 'light',
  },
  {
    name: 'Light gray, dark set',
    background: '#f1f3f4',
    theme: 'dark',
  },
]

/** One canvas per size of one icon, as the page draws it. */
function iconPixels(state: ToolbarIconState, theme: ToolbarIconTheme): Record<string, number[]> {
  return Object.fromEntries(
    TOOLBAR_ICON_SIZES.map((size) => [size, Array.from(drawToolbarIcon(state, theme, size).data)])
  )
}

async function drawSheet(page: Page, toolbars: typeof TOOLBARS): Promise<void> {
  const rows = STATES.map(({ state, label }) => ({
    label,
    toolbars: toolbars.map((toolbar) => ({ ...toolbar, pixels: iconPixels(state, toolbar.theme) })),
  }))

  await page.setViewportSize({ width: 190 + toolbars.length * 250, height: 120 + STATES.length * 112 })
  await page.setContent(
    '<body style="margin:0;font:13px system-ui;background:#fff;color:#111"><div id="root" style="padding:12px"></div></body>'
  )
  await page.evaluate(
    ({ rows: sheetRows, toolbars: heads }) => {
      const root = document.getElementById('root')

      if (root === null) {
        return
      }

      const cell = (pixels: Record<string, number[]>, background: string): HTMLElement => {
        const box = document.createElement('div')

        box.style.cssText = `display:flex;align-items:center;gap:14px;width:240px;height:104px;background:${background};padding:0 10px;box-sizing:border-box`

        const draw = (size: number, scale: number, cssSize: number): void => {
          const canvas = document.createElement('canvas')

          canvas.width = size
          canvas.height = size
          canvas.style.cssText = `width:${cssSize}px;height:${cssSize}px;image-rendering:pixelated`
          canvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pixels[size]), size, size), 0, 0)
          box.append(canvas)
          void scale
        }

        draw(16, 1, 16)
        draw(24, 1, 24)
        draw(32, 1, 32)
        draw(32, 3, 96)

        return box
      }
      const header = document.createElement('div')

      header.style.cssText = 'display:flex;gap:10px;margin-left:180px;margin-bottom:6px;font-weight:600'
      for (const head of heads) {
        const title = document.createElement('div')

        title.style.width = '240px'
        title.textContent = head.name
        header.append(title)
      }
      root.append(header)

      for (const row of sheetRows) {
        const line = document.createElement('div')
        const name = document.createElement('div')

        line.style.cssText = 'display:flex;gap:10px;margin-bottom:8px;align-items:center'
        name.style.cssText = 'width:170px;font-weight:600'
        name.textContent = row.label
        line.append(name)
        for (const toolbar of row.toolbars) {
          line.append(cell(toolbar.pixels, toolbar.background))
        }
        root.append(line)
      }
    },
    { rows, toolbars }
  )
}

test.describe('the toolbar icon family', () => {
  test('all seven states on light and dark toolbars, at actual and enlarged size', async ({ extension }) => {
    const page = await extension.context.newPage()
    const folder = join(SCREENSHOTS, 'toolbar-icons')

    mkdirSync(folder, { recursive: true })
    await drawSheet(page, TOOLBARS)
    await page.screenshot({ path: join(folder, 'family.png') })
    await test.info().attach('toolbar icon family', { path: join(folder, 'family.png'), contentType: 'image/png' })
    await expect(page.locator('canvas')).toHaveCount(STATES.length * TOOLBARS.length * 4)
  })
})
