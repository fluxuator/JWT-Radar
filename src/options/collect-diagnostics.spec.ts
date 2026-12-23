import { resetDiagnostics } from '../lib/diagnostic-errors'

import { collectDiagnostics, WORKER_REPLY_TIMEOUT_MS } from './collect-diagnostics'

const GRANT = 'https://private-host.example/*'

interface Stub {
  sendMessage?: () => Promise<unknown>
  throwOn?: string[]
}

function stubChrome({ sendMessage, throwOn = [] }: Stub = {}): void {
  const reply = sendMessage ?? (() => Promise.resolve({ errors: [], uptimeMs: 120_000 }))
  const guard = <T>(name: string, value: T): T => {
    if (throwOn.includes(name)) {
      throw new Error(`${name} failed with https://leak.example and eyJabc.def.ghi`)
    }

    return value
  }

  vi.stubGlobal('chrome', {
    runtime: {
      getManifest: () => guard('getManifest', { version: '1.0.3', manifest_version: 3 }),
      sendMessage: reply,
    },
    storage: {
      local: {
        get: () => guard('storage', Promise.resolve({ pausedOrigins: [GRANT, 'https://other.example/*'] })),
      },
      session: {},
    },
    permissions: {
      getAll: () =>
        guard('getAll', Promise.resolve({ origins: [GRANT, 'https://other.example/*', 'https://c.example/*'] })),
      contains: () => Promise.resolve(true),
    },
    alarms: {},
    scripting: {},
    webRequest: {},
    offscreen: {},
  })
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131.0.6778.86 Safari/537.36',
    platform: 'MacIntel',
  })
}

/** A worker that is stuck: the promise never settles. */
function neverAnswers(): Promise<never> {
  return new Promise(() => {
    // Intentionally never resolved.
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  resetDiagnostics()
})

describe('collectDiagnostics', () => {
  it('reads the version, browser, counts and settings, and no site names', async () => {
    stubChrome()

    const input = await collectDiagnostics()

    expect(input.extensionVersion).toBe('1.0.3')
    expect(input.manifestVersion).toBe(3)
    expect(input.browser).toBe('Chrome 131.0.6778.86')
    expect(input.operatingSystem).toBe('MacIntel')
    expect(input.serviceWorker).toEqual({ uptimeMs: 120_000 })
    expect(input.sites).toEqual({
      allowed: 3,
      active: 1,
      paused: 2,
    })
    expect(input.prefs).toBeTruthy()
    expect(JSON.stringify(input)).not.toContain('private-host')
    expect(JSON.stringify(input)).not.toContain('other.example')
  })

  it('marks an API that is not there as missing', async () => {
    stubChrome()

    expect((await collectDiagnostics()).apis.offscreen).toBe(true)
    expect((await collectDiagnostics()).apis.OffscreenCanvas).toBe(false)
  })

  it('turns a failing browser API into a missing value without leaking its error text', async () => {
    stubChrome({ throwOn: ['getManifest', 'getAll'] })

    const input = await collectDiagnostics()

    expect(input.extensionVersion).toBeNull()
    expect(input.manifestVersion).toBeNull()
    expect(input.sites).toBeNull()
    expect(JSON.stringify(input)).not.toContain('leak.example')
    expect(JSON.stringify(input)).not.toContain('eyJ')
  })

  it('reports a worker that rejects the message as not responding', async () => {
    stubChrome({ sendMessage: () => Promise.reject(new Error('Receiving end does not exist')) })

    const input = await collectDiagnostics()

    expect(input.serviceWorker).toBeNull()
    expect(input.errors).toBeNull()
  })

  it('reports a worker that never answers as not responding after the timeout', async () => {
    vi.useFakeTimers()
    stubChrome({ sendMessage: neverAnswers })

    const pending = collectDiagnostics()

    await vi.advanceTimersByTimeAsync(WORKER_REPLY_TIMEOUT_MS + 100)

    expect((await pending).serviceWorker).toBeNull()
  })

  it('shows a freshly restarted worker as running a short time with no errors', async () => {
    stubChrome({ sendMessage: () => Promise.resolve({ errors: [], uptimeMs: 800 }) })

    const input = await collectDiagnostics()

    expect(input.serviceWorker).toEqual({ uptimeMs: 800 })
    expect(input.errors).toEqual([])
  })

  it('drops anything in the worker reply that is not an allowed counter', async () => {
    stubChrome({
      sendMessage: () =>
        Promise.resolve({
          uptimeMs: 5000,
          errors: [
            {
              component: 'clipboard',
              code: 'CLIPBOARD_READ_FAILED',
              count: 1,
              message: 'eyJabc.def.ghi',
            },
            {
              component: 'tab https://x.example',
              code: 'ICON_UPDATE_FAILED',
              count: 1,
            },
          ],
        }),
    })

    const input = await collectDiagnostics()

    expect(input.errors).toEqual([
      {
        component: 'clipboard',
        code: 'CLIPBOARD_READ_FAILED',
        count: 1,
      },
    ])
  })
})
