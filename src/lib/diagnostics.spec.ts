import { buildDiagnostics, DIAGNOSTIC_APIS, DiagnosticsInput, safeText } from './diagnostics'
import { DEFAULT_PREFS } from './prefs'

const apis = Object.fromEntries(DIAGNOSTIC_APIS.map((name) => [name, true])) as DiagnosticsInput['apis']

const full: DiagnosticsInput = {
  extensionVersion: '1.0.3',
  manifestVersion: 3,
  browser: 'Chrome 131.0.6778.86',
  operatingSystem: 'macOS',
  architecture: 'arm',
  serviceWorker: { uptimeMs: 12 * 60_000 },
  apis,
  clipboardRead: true,
  clipboardWrite: false,
  sites: {
    allowed: 4,
    active: 3,
    paused: 1,
  },
  prefs: {
    ...DEFAULT_PREFS,
    autoClearClipboard: true,
    clipboardTimeoutMs: 30_000,
  },
  errors: [
    {
      component: 'toolbar-icon',
      code: 'ICON_UPDATE_FAILED',
      count: 2,
    },
  ],
}

const empty: DiagnosticsInput = {
  extensionVersion: null,
  manifestVersion: null,
  browser: null,
  operatingSystem: null,
  architecture: null,
  serviceWorker: null,
  apis: Object.fromEntries(DIAGNOSTIC_APIS.map((name) => [name, null])) as DiagnosticsInput['apis'],
  clipboardRead: null,
  clipboardWrite: null,
  sites: null,
  prefs: null,
  errors: null,
}

describe('buildDiagnostics', () => {
  it('lists every allowed section with its values', () => {
    const report = buildDiagnostics(full)

    expect(report).toContain('Version: 1.0.3')
    expect(report).toContain('Manifest version: 3')
    expect(report).toContain('Name and version: Chrome 131.0.6778.86')
    expect(report).toContain('Status: Responding')
    expect(report).toContain('Running for: 12 min')
    expect(report).toContain('webRequest: available')
    expect(report).toContain('Clipboard read: granted')
    expect(report).toContain('Clipboard write: not granted')
    expect(report).toContain('Allowed: 4')
    expect(report).toContain('Active: 3')
    expect(report).toContain('Paused: 1')
    expect(report).toContain('Auto-clear: on')
    expect(report).toContain('Timeout: 30 s')
    expect(report).toContain('ICON_UPDATE_FAILED (toolbar-icon): 2')
  })

  it('prints Unavailable for every missing value instead of inventing one', () => {
    const report = buildDiagnostics(empty)

    expect(report).toContain('Version: Unavailable')
    expect(report).toContain('Status: Not responding')
    expect(report).toContain('webRequest: Unavailable')
    expect(report).toContain('Clipboard read: Unavailable')
    expect(report).toContain('Allowed: Unavailable')
    expect(report).toContain('Auto-clear: Unavailable')
    expect(report).toContain('Unavailable: the service worker did not answer.')
  })

  it('says none were recorded, and that counters reset with the worker', () => {
    const report = buildDiagnostics({ ...full, errors: [] })

    expect(report).toContain('None recorded.')
    expect(report).toContain('start again whenever Chrome restarts the service worker')
  })

  it('reports an API the browser lacks as missing', () => {
    expect(
      buildDiagnostics({
        ...full,
        apis: {
          ...apis,
          offscreen: false,
        },
      })
    ).toContain('offscreen: missing')
  })

  it('keeps JWTs, URLs, cookies and credentials out of every free text field', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.c2ln'
    const report = buildDiagnostics({
      ...full,
      extensionVersion: `1.0.3 ${jwt}`,
      browser: 'Chrome https://intranet.example/app?token=abc',
      operatingSystem: 'session=abc123; Path=/; HttpOnly',
      architecture: 'Authorization: Bearer abc',
    })

    for (const secret of [jwt, 'eyJ', 'intranet.example', 'https://', 'session=', 'HttpOnly', 'Bearer', 'token=']) {
      expect(report).not.toContain(secret)
    }
    expect(report).toContain('Version: Unavailable')
    expect(report).toContain('Name and version: Unavailable')
  })

  it('has no field that could hold a site name', () => {
    // Even if a whole Prefs object were passed by mistake, the report prints only the allowed fields.
    const prefs = {
      ...DEFAULT_PREFS,
      pausedOrigins: ['https://private.example'],
    } as unknown as DiagnosticsInput['prefs']
    const report = buildDiagnostics({ ...full, prefs })

    expect(report).not.toContain('private.example')
    expect(report).toContain('Paused: 1')
  })
})

describe('safeText', () => {
  it.each(['Chrome 131.0.6778.86', 'macOS', 'Windows 11', 'x86 (64-bit)', 'Linux x86_64'])('accepts %s', (value) => {
    expect(safeText(value)).toBe(value)
  })

  it.each([
    'https://example.com',
    'a=b; c=d',
    'eyJhbGciOiJIUzI1NiJ9.e30.sig',
    '',
    'x'.repeat(41),
    'line one\nline two',
  ])('rejects %j', (value) => {
    expect(safeText(value)).toBeNull()
  })

  it('rejects values that are not text', () => {
    expect(safeText(42)).toBeNull()
    expect(safeText(undefined)).toBeNull()
  })
})
