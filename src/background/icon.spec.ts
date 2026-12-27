import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { copyTextToTab } from './copy'
import {
  clearTabRuntime,
  copyWithFeedback,
  handleExpiryAlarm,
  isCopyActive,
  renderTab,
  resolveIconTheme,
  scanner as iconScanner,
} from './icon'
import { scanFrameData } from './scan-frames'

vi.mock('./copy', () => ({ copyTextToTab: vi.fn(() => Promise.resolve(false)) }))
vi.mock('./scan-frames', () => ({ scanFrameData: vi.fn() }))
// The drawing has its own specs. Here the icon is the pair that was asked for.
vi.mock('./toolbar-images', () => ({
  toolbarImages: vi.fn((state: string, theme: string) => ({ state, theme })),
}))

// Synthetic JWTs, not real credentials. The second one expired in 2001.
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'
const EXPIRED = 'eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjEwMDAwMDAwMDB9.c2lnbmF0dXJl'
const SITE = 'https://app.example.test'
const TAB_ID = 9
const NOW = Date.now()

let fake: FakeChrome

const lastCall = (spy: unknown) => vi.mocked(spy as (arg: unknown) => unknown).mock.lastCall?.[0]
const icon = () => (lastCall(fake.spies.action.setIcon) as { imageData?: unknown }).imageData
const title = () => (lastCall(fake.spies.action.setTitle) as { title: string }).title
const badge = () => (lastCall(fake.spies.action.setBadgeText) as { text: string }).text

const withTokens = (...tokens: string[]) => {
  fake.session[`tokens:${TAB_ID}`] = {
    origin: SITE,
    tokens: tokens.map((token) => ({
      token,
      sources: ['header'],
      firstSeen: NOW,
      lastSeen: NOW,
    })),
  }
}

beforeEach(() => {
  fake = fakeChrome({ grants: [`${SITE}/*`], tabs: [{ id: TAB_ID, url: `${SITE}/` } as chrome.tabs.Tab] })
  vi.stubGlobal('chrome', fake.chrome)
  clearTabRuntime(TAB_ID)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(renderTab, () => {
  it('shows the not allowed radar and asks for access on a site that is not allowed', async () => {
    fake.grants.length = 0

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'inactive', theme: 'light' })
    expect(title()).toBe('JWT Radar - Website not allowed')
    expect(badge()).toBe('')
  })

  it('shows the scanning radar without a reload badge on a monitored page that has no token yet', async () => {
    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'idle', theme: 'light' })
    expect(title()).toBe('JWT Radar - Scanning on, waiting for JWT tokens')
    expect(badge()).toBe('')
  })

  it('shows the reload badge on a page marked for a reload', async () => {
    fake.session[`reload:${TAB_ID}`] = true

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'waiting', theme: 'light' })
    expect(badge()).toBe('↻')
  })

  it('shows the active icon and the count of every token when expired tokens are shown', async () => {
    fake.local.hideExpiredTokens = false
    withTokens(JWT, EXPIRED)

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'active', theme: 'light' })
    expect(title()).toBe('JWT Radar - 2 tokens detected')
    expect(badge()).toBe('2')
  })

  it('counts only the visible tokens when expired tokens are hidden', async () => {
    withTokens(JWT, EXPIRED)

    await renderTab(TAB_ID)

    expect(badge()).toBe('1')
  })

  it('sets an alarm for the next expiry while expired tokens are hidden, so the count follows the clock', async () => {
    const exp = Math.floor(NOW / 1000) + 600
    const soon = `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ exp })).replace(/=+$/, '')}.c2ln`

    withTokens(soon)

    await renderTab(TAB_ID)

    expect(fake.spies.alarms.create).toHaveBeenCalledWith(`jwt-radar-expiry:${TAB_ID}`, { when: exp * 1000 + 1000 })
  })

  it('clears the expiry alarm when nothing is left to expire', async () => {
    withTokens(JWT)

    await renderTab(TAB_ID)

    expect(fake.spies.alarms.create).not.toHaveBeenCalled()
    expect(fake.spies.alarms.clear).toHaveBeenCalledWith(`jwt-radar-expiry:${TAB_ID}`)
  })

  it('shows the expired icon when every token expired', async () => {
    withTokens(EXPIRED)

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'expired', theme: 'light' })
  })

  it('hides tokens and shows the paused radar on a paused site', async () => {
    withTokens(JWT)
    fake.local.pausedOrigins = [`${SITE}/*`]

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'paused', theme: 'light' })
    expect(title()).toBe('JWT Radar - Scanning off')
    expect(badge()).toBe('')
  })

  it('draws the dark icon set when the OS is dark and the theme follows it', async () => {
    fake.local.systemDark = true

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'idle', theme: 'dark' })
  })

  it('shows the unsupported radar on a page that cannot be read', async () => {
    fake.chrome.tabs.get = vi.fn(() =>
      Promise.resolve({ id: TAB_ID, url: 'chrome-extension://abc/popup.html' } as chrome.tabs.Tab)
    )

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'unsupported', theme: 'light' })
    expect(title()).toBe('JWT Radar - Unsupported page')
  })

  it('keeps the not allowed radar when Chrome hides the URL of the tab', async () => {
    fake.grants.length = 0
    fake.chrome.tabs.get = vi.fn(() => Promise.resolve({ id: TAB_ID } as chrome.tabs.Tab))

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'inactive', theme: 'light' })
  })

  it('keeps the paused radar on a paused site that still has detected tokens', async () => {
    withTokens(JWT)
    fake.local.pausedOrigins = [`${SITE}/*`]

    await renderTab(TAB_ID)

    expect(icon()).toEqual({ state: 'paused', theme: 'light' })
  })

  it('does nothing for a tab that is gone', async () => {
    await renderTab(404)

    expect(fake.spies.action.setIcon).not.toHaveBeenCalled()
  })
})

describe(copyWithFeedback, () => {
  it('shows the failure mark when the copy fails, and reports the failure', async () => {
    withTokens(JWT)
    vi.mocked(copyTextToTab).mockResolvedValueOnce(false)

    expect(await copyWithFeedback(TAB_ID, JWT)).toBe(false)
    expect(isCopyActive(TAB_ID)).toBe(false)
    expect(badge()).toBe('!')
    expect(title()).toBe('JWT Radar - Copy failed')
  })
})

describe('copy feedback timing', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the copied icon after a copy, then goes back to the token state', async () => {
    withTokens(JWT)
    vi.mocked(copyTextToTab).mockResolvedValueOnce(true)

    expect(await copyWithFeedback(TAB_ID, JWT)).toBe(true)
    expect(isCopyActive(TAB_ID)).toBe(true)
    expect(icon()).toEqual({ state: 'copied', theme: 'light' })

    await vi.advanceTimersByTimeAsync(2000)

    expect(isCopyActive(TAB_ID)).toBe(false)
    expect(icon()).toEqual({ state: 'active', theme: 'light' })
  })

  it('clears the failure mark after three seconds', async () => {
    withTokens(JWT)
    vi.mocked(copyTextToTab).mockResolvedValueOnce(false)
    await copyWithFeedback(TAB_ID, JWT)

    await vi.advanceTimersByTimeAsync(3000)

    expect(badge()).not.toBe('!')
    expect(title()).not.toBe('JWT Radar - Copy failed')
  })

  it('drops pending feedback when the tab navigates or closes', async () => {
    withTokens(JWT)
    vi.mocked(copyTextToTab).mockResolvedValueOnce(true)
    await copyWithFeedback(TAB_ID, JWT)

    clearTabRuntime(TAB_ID)

    expect(isCopyActive(TAB_ID)).toBe(false)
  })
})

describe('scanner', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })

  afterEach(() => {
    iconScanner.cancel(TAB_ID)
    vi.useRealTimers()
  })

  it('draws the sweep frames on the toolbar icon of the tab', async () => {
    vi.mocked(scanFrameData).mockReturnValue({} as ReturnType<typeof scanFrameData>)

    iconScanner.start(TAB_ID)
    await vi.advanceTimersByTimeAsync(0)

    expect(fake.spies.action.setIcon).toHaveBeenCalledWith({ tabId: TAB_ID, imageData: {} })
    expect(scanFrameData).toHaveBeenCalledWith(0, 'light')
    expect(iconScanner.isRunning(TAB_ID)).toBe(true)
  })

  it('stops the sweep and redraws the static icon when a frame cannot be drawn', async () => {
    vi.mocked(scanFrameData).mockImplementation(() => {
      throw new Error('2d context unavailable')
    })

    iconScanner.start(TAB_ID)
    await vi.advanceTimersByTimeAsync(0)

    expect(iconScanner.isRunning(TAB_ID)).toBe(false)
    expect(icon()).toEqual({ state: 'idle', theme: 'light' })
  })
})

describe(resolveIconTheme, () => {
  it('follows an explicit theme, then the mirrored OS flag, then the light set', async () => {
    expect(await resolveIconTheme('dark')).toBe('dark')
    expect(await resolveIconTheme('system')).toBe('light')

    fake.local.systemDark = true
    expect(await resolveIconTheme('system')).toBe('dark')
  })
})

describe(handleExpiryAlarm, () => {
  it('redraws the tab of an expiry alarm', async () => {
    withTokens(JWT)

    await handleExpiryAlarm(`jwt-radar-expiry:${TAB_ID}`)

    expect(fake.spies.action.setBadgeText).toHaveBeenCalled()
  })

  it('ignores other alarms', async () => {
    await handleExpiryAlarm('clipboard-cleanup')
    await handleExpiryAlarm('jwt-radar-expiry:abc')

    expect(fake.spies.action.setBadgeText).not.toHaveBeenCalled()
  })
})
