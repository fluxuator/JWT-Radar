import { isAuthorized } from './access'
import { scheduleCleanup } from './clipboard'
import { showToastInTab } from './copy'
import { copyWithFeedback, renderTab } from './icon'
import { runQuickCopy } from './quick-copy'
import { getTab } from './session'

vi.mock('./access', () => ({ isAuthorized: vi.fn(() => Promise.resolve(true)) }))
vi.mock('./clipboard', () => ({ scheduleCleanup: vi.fn(() => Promise.resolve()) }))
vi.mock('./copy', () => ({ showToastInTab: vi.fn(() => Promise.resolve(true)) }))
vi.mock('./icon', () => ({
  copyWithFeedback: vi.fn(() => Promise.resolve(true)),
  renderTab: vi.fn(() => Promise.resolve()),
  resolveIconTheme: vi.fn(() => Promise.resolve('light')),
}))
vi.mock('./session', () => ({ getTab: vi.fn(() => Promise.resolve(undefined)) }))

const TAB_URL = 'https://app.example.com/dashboard'
const NOW = Date.now()
// Synthetic unsigned tokens. The second one expired in 2001.
const LIVE_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'
const EXPIRED_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjEwMDAwMDAwMDB9.c2lnbmF0dXJl'

const record = (
  token: string,
  lastSeen = NOW
): {
  token: string
  sources: []
  firstSeen: number
  lastSeen: number
} => ({
  token,
  sources: [],
  firstSeen: lastSeen,
  lastSeen,
})

let local: Record<string, unknown>
let openPopup: ReturnType<typeof vi.fn>
let tabs: { id?: number; url?: string }[]

beforeEach(() => {
  local = {}
  tabs = [{ id: 5, url: TAB_URL }]
  openPopup = vi.fn(() => Promise.resolve())
  vi.stubGlobal('chrome', {
    tabs: { query: vi.fn(() => Promise.resolve(tabs)) },
    action: { openPopup },
    storage: {
      local: {
        get: vi.fn((key: string | null) =>
          Promise.resolve(key === null ? { ...local } : key in local ? { [key]: local[key] } : {})
        ),
      },
    },
  })
  vi.mocked(isAuthorized).mockResolvedValue(true)
  vi.mocked(getTab).mockResolvedValue({ origin: 'https://app.example.com', tokens: [record('aaa.bbb.ccc')] })
  vi.mocked(copyWithFeedback).mockResolvedValue(true)
  vi.mocked(showToastInTab).mockClear()
  vi.mocked(scheduleCleanup).mockClear()
  vi.mocked(renderTab).mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe(runQuickCopy, () => {
  it('does nothing when no tab is active', async () => {
    tabs = []

    await runQuickCopy()

    expect(copyWithFeedback).not.toHaveBeenCalled()
    expect(openPopup).not.toHaveBeenCalled()
  })

  it('copies the one eligible token, schedules cleanup and shows a success toast', async () => {
    await runQuickCopy()

    expect(copyWithFeedback).toHaveBeenCalledWith(5, 'aaa.bbb.ccc')
    expect(scheduleCleanup).toHaveBeenCalledWith('aaa.bbb.ccc', 5)
    expect(renderTab).toHaveBeenCalledWith(5)
    expect(showToastInTab).toHaveBeenCalledWith(5, expect.objectContaining({ tone: 'success' }))
  })

  it('shows an error toast and schedules nothing when the copy fails', async () => {
    vi.mocked(copyWithFeedback).mockResolvedValue(false)

    await runQuickCopy()

    expect(scheduleCleanup).not.toHaveBeenCalled()
    expect(showToastInTab).toHaveBeenCalledWith(5, expect.objectContaining({ tone: 'error' }))
  })

  it('opens the popup instead of copying when more than one token is eligible', async () => {
    vi.mocked(getTab).mockResolvedValue({
      origin: 'https://app.example.com',
      tokens: [record('aaa.bbb.ccc'), record('ddd.eee.fff')],
    })

    await runQuickCopy()

    expect(copyWithFeedback).not.toHaveBeenCalled()
    expect(openPopup).toHaveBeenCalledOnce()
  })

  it('does not copy from another origin than the active tab', async () => {
    vi.mocked(getTab).mockResolvedValue({ origin: 'https://other.example.com', tokens: [record('aaa.bbb.ccc')] })

    await runQuickCopy()

    expect(copyWithFeedback).not.toHaveBeenCalled()
  })

  it('does not copy on a site the user has not allowed, and opens the popup for the reason', async () => {
    vi.mocked(isAuthorized).mockResolvedValue(false)

    await runQuickCopy()

    expect(copyWithFeedback).not.toHaveBeenCalled()
    expect(openPopup).toHaveBeenCalledOnce()
    expect(showToastInTab).not.toHaveBeenCalled()
  })

  it('shows a toast on an allowed page when Chrome refuses to open the popup', async () => {
    vi.mocked(getTab).mockResolvedValue({
      origin: 'https://app.example.com',
      tokens: [record('aaa.bbb.ccc'), record('ddd.eee.fff')],
    })
    openPopup.mockRejectedValue(new Error('not allowed'))

    await runQuickCopy()

    expect(showToastInTab).toHaveBeenCalledWith(5, expect.objectContaining({ tone: 'info' }))
  })

  it('reports a failed copy to a user who had switched the removed feedback option off', async () => {
    vi.mocked(getTab).mockResolvedValue({ origin: 'https://app.example.com', tokens: [record('aaa.bbb.ccc')] })
    vi.mocked(copyWithFeedback).mockResolvedValue(false)
    local = { quickCopyFeedback: false }

    await runQuickCopy()

    expect(showToastInTab).toHaveBeenCalledWith(5, expect.objectContaining({ tone: 'error' }))
  })

  it('does not copy a token that has passed the retention window', async () => {
    local = { tokenRetentionMs: 60_000 }
    vi.mocked(getTab).mockResolvedValue({
      origin: 'https://app.example.com',
      tokens: [record('aaa.bbb.ccc', NOW - 5 * 60_000)],
    })

    await runQuickCopy()

    expect(copyWithFeedback).not.toHaveBeenCalled()
  })

  describe('with an expired token next to a live one', () => {
    beforeEach(() => {
      vi.mocked(getTab).mockResolvedValue({
        origin: 'https://app.example.com',
        tokens: [record(LIVE_JWT), record(EXPIRED_JWT)],
      })
    })

    it('copies the live token when expired tokens are hidden, because it is the only visible one', async () => {
      await runQuickCopy()

      expect(copyWithFeedback).toHaveBeenCalledWith(5, LIVE_JWT)
      expect(openPopup).not.toHaveBeenCalled()
    })

    it('opens the popup to choose when expired tokens are shown', async () => {
      local = { hideExpiredTokens: false }

      await runQuickCopy()

      expect(copyWithFeedback).not.toHaveBeenCalled()
      expect(openPopup).toHaveBeenCalledOnce()
    })
  })
})
