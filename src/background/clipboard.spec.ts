import {
  CLEANUP_RESULT_KEY,
  CleanupResult,
  CLEARED_CLIPBOARD_VALUE,
  fingerprintOf,
  PENDING_KEY,
} from '../lib/clipboard-cleanup'
import { recordDiagnostic } from '../lib/diagnostic-errors'

import { CLEANUP_ALARM, disarmCleanup, runCleanup, scheduleCleanup } from './clipboard'

vi.mock('../lib/diagnostic-errors', () => ({ recordDiagnostic: vi.fn() }))

const TOKEN = 'aaa.bbb.ccc'
const TAB_ID = 4
const NOW = Date.now()

let session: Record<string, unknown>
let local: Record<string, unknown>
let granted: boolean
let clipboardText: string | null
let messages: unknown[]
let offscreenOpen: boolean

const alarms = new Map<string, { when?: number }>()

beforeEach(() => {
  session = {}
  local = { autoClearClipboard: true, clipboardTimeoutMs: 60_000 }
  granted = true
  clipboardText = null
  messages = []
  offscreenOpen = false
  alarms.clear()
  vi.stubGlobal('chrome', {
    permissions: { contains: vi.fn(() => Promise.resolve(granted)) },
    storage: {
      session: {
        get: vi.fn((key: string) => Promise.resolve(key in session ? { [key]: session[key] } : {})),
        set: vi.fn((items: Record<string, unknown>) => Promise.resolve(void Object.assign(session, items))),
        remove: vi.fn((key: string) => Promise.resolve(void delete session[key])),
      },
      local: {
        get: vi.fn(() => Promise.resolve({ ...local })),
      },
    },
    alarms: {
      create: vi.fn((name: string, info: { when?: number }) => {
        alarms.set(name, info)

        return Promise.resolve()
      }),
      clear: vi.fn((name: string) => Promise.resolve(alarms.delete(name))),
    },
    offscreen: {
      Reason: {
        CLIPBOARD: 'CLIPBOARD',
      },
      hasDocument: vi.fn(() => Promise.resolve(offscreenOpen)),
      createDocument: vi.fn(() => {
        offscreenOpen = true

        return Promise.resolve()
      }),
      closeDocument: vi.fn(() => {
        offscreenOpen = false

        return Promise.resolve()
      }),
    },
    runtime: {
      sendMessage: vi.fn((message: { op: 'read' | 'write'; text?: string }) => {
        messages.push(message)
        if (message.op === 'read') {
          return Promise.resolve({ ok: true, value: clipboardText ?? '' })
        }
        clipboardText = message.text ?? null

        return Promise.resolve({ ok: true })
      }),
    },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe(scheduleCleanup, () => {
  it('tracks nothing when the clipboard permissions are not granted', async () => {
    granted = false

    await scheduleCleanup(TOKEN, TAB_ID)

    expect(session[PENDING_KEY]).toBeUndefined()
    expect(alarms.size).toBe(0)
  })

  it('records the copy with a deadline and arms the cleanup alarm when auto-clear is on', async () => {
    await scheduleCleanup(TOKEN, TAB_ID)

    const pending = session[PENDING_KEY] as {
      fingerprint: string
      deadlineMs: number
      tabId: number
    }

    expect(pending.fingerprint).toBe(await fingerprintOf(TOKEN))
    expect(pending.tabId).toBe(TAB_ID)
    expect(pending.deadlineMs).toBeGreaterThan(NOW)
    expect(alarms.get(CLEANUP_ALARM)?.when).toBe(pending.deadlineMs)
    // The countdown lives in the popup only: no alarm redraws the toolbar icon.
    expect([...alarms.keys()]).toEqual([CLEANUP_ALARM])
  })

  it('tracks the copy without a deadline and no alarm when auto-clear is off', async () => {
    local = { autoClearClipboard: false, clipboardTimeoutMs: 60_000 }

    await scheduleCleanup(TOKEN, TAB_ID)

    expect(session[PENDING_KEY]).toMatchObject({ deadlineMs: null, tabId: TAB_ID })
    expect(alarms.has(CLEANUP_ALARM)).toBe(false)
  })

  it('replaces an earlier tracked copy instead of keeping both', async () => {
    await scheduleCleanup('old.token.value', TAB_ID)
    await scheduleCleanup(TOKEN, TAB_ID)

    expect((session[PENDING_KEY] as { fingerprint: string }).fingerprint).toBe(await fingerprintOf(TOKEN))
  })
})

describe(runCleanup, () => {
  it('reads nothing when no copy is tracked', async () => {
    expect(await runCleanup()).toBe('none')

    expect(messages).toEqual([])
  })

  it('replaces the copied token when the clipboard still holds it', async () => {
    await scheduleCleanup(TOKEN, TAB_ID)
    clipboardText = TOKEN

    expect(await runCleanup()).toBe('cleared')
    expect(clipboardText).toBe(CLEARED_CLIPBOARD_VALUE)
    expect(session[PENDING_KEY]).toBeUndefined()
    expect(offscreenOpen).toBe(false)
  })

  it('records the cleared copy by fingerprint and copy identity, never by token', async () => {
    await scheduleCleanup(TOKEN, TAB_ID, { origin: 'manual', copyId: 'copy-7' })
    clipboardText = TOKEN

    await runCleanup()

    const result = session[CLEANUP_RESULT_KEY] as CleanupResult

    expect(result).toMatchObject({
      fingerprint: await fingerprintOf(TOKEN),
      origin: 'manual',
      copyId: 'copy-7',
    })
    expect(typeof result.clearedAt).toBe('number')
    expect(JSON.stringify(session[CLEANUP_RESULT_KEY])).not.toContain(TOKEN)
  })

  it('records no cleared result when the clipboard was left alone', async () => {
    await scheduleCleanup(TOKEN, TAB_ID)
    clipboardText = 'something else'

    await runCleanup()

    expect(session[CLEANUP_RESULT_KEY]).toBeUndefined()
  })

  it('leaves clipboard content that is not the copied token', async () => {
    await scheduleCleanup(TOKEN, TAB_ID)
    clipboardText = 'something the user copied later'

    expect(await runCleanup()).toBe('unchanged')

    expect(messages.some((message) => (message as { op: string }).op === 'write')).toBe(false)
    expect(clipboardText).toBe('something the user copied later')
    expect(session[PENDING_KEY]).toBeUndefined()
  })

  it('drops the tracked copy without writing when the permission was revoked', async () => {
    await scheduleCleanup(TOKEN, TAB_ID)
    granted = false
    clipboardText = TOKEN

    expect(await runCleanup()).toBe('unchanged')

    expect(messages).toEqual([])
    expect(session[PENDING_KEY]).toBeUndefined()
  })

  it('records a diagnostic and does not write when the read fails', async () => {
    await scheduleCleanup(TOKEN, TAB_ID)
    vi.mocked(chrome.runtime.sendMessage).mockResolvedValueOnce(undefined)

    await runCleanup()

    expect(recordDiagnostic).toHaveBeenCalledWith('clipboard', 'CLIPBOARD_READ_FAILED')
    expect(messages.some((message) => (message as { op: string }).op === 'write')).toBe(false)
    expect(session[PENDING_KEY]).toBeUndefined()
  })
})

describe(disarmCleanup, () => {
  it('stops the timer but keeps the copy tracked for the manual command', async () => {
    await scheduleCleanup(TOKEN, TAB_ID)

    await disarmCleanup()

    expect(alarms.has(CLEANUP_ALARM)).toBe(false)
    expect(session[PENDING_KEY]).toMatchObject({ deadlineMs: null, tabId: TAB_ID })
  })
})
