import {
  diagnosticSnapshot,
  MAX_DIAGNOSTIC_COUNT,
  MAX_DIAGNOSTIC_ENTRIES,
  recordDiagnostic,
  resetDiagnostics,
  sanitizeDiagnosticErrors,
} from './diagnostic-errors'

beforeEach(resetDiagnostics)

describe('recordDiagnostic', () => {
  it('counts repeats of one component and code together', () => {
    recordDiagnostic('toolbar-icon', 'ICON_UPDATE_FAILED')
    recordDiagnostic('toolbar-icon', 'ICON_UPDATE_FAILED')
    recordDiagnostic('clipboard', 'CLIPBOARD_READ_FAILED')

    expect(diagnosticSnapshot()).toEqual([
      {
        component: 'toolbar-icon',
        code: 'ICON_UPDATE_FAILED',
        count: 2,
      },
      {
        component: 'clipboard',
        code: 'CLIPBOARD_READ_FAILED',
        count: 1,
      },
    ])
  })

  it('stops a count at the cap', () => {
    for (let index = 0; index < MAX_DIAGNOSTIC_COUNT + 50; index++) {
      recordDiagnostic('toolbar-icon', 'ICON_UPDATE_FAILED')
    }

    expect(diagnosticSnapshot()[0].count).toBe(MAX_DIAGNOSTIC_COUNT)
  })

  it('never keeps more distinct entries than the limit', () => {
    expect(MAX_DIAGNOSTIC_ENTRIES).toBeGreaterThanOrEqual(5)
    recordDiagnostic('content-scripts', 'CONTENT_SCRIPT_SYNC_FAILED')
    recordDiagnostic('toolbar-icon', 'ICON_UPDATE_FAILED')
    recordDiagnostic('request-reader', 'REQUEST_HANDLING_FAILED')
    recordDiagnostic('page-reader', 'CANDIDATE_HANDLING_FAILED')
    recordDiagnostic('clipboard', 'CLIPBOARD_READ_FAILED')

    expect(diagnosticSnapshot().length).toBeLessThanOrEqual(MAX_DIAGNOSTIC_ENTRIES)
  })

  it('returns a copy, so a caller cannot change the counters', () => {
    recordDiagnostic('clipboard', 'CLIPBOARD_READ_FAILED')
    diagnosticSnapshot()[0].count = 500

    expect(diagnosticSnapshot()[0].count).toBe(1)
  })

  it('starts again from zero after a service worker restart', () => {
    recordDiagnostic('clipboard', 'CLIPBOARD_READ_FAILED')
    resetDiagnostics()

    expect(diagnosticSnapshot()).toEqual([])
  })
})

describe('sanitizeDiagnosticErrors', () => {
  it('keeps allowed entries and drops everything else, including extra fields', () => {
    const reply = [
      {
        component: 'clipboard',
        code: 'CLIPBOARD_READ_FAILED',
        count: 2,
        message: 'secret token eyJabc.def.ghi',
      },
      {
        component: 'clipboard',
        code: 'NOT_A_CODE',
        count: 1,
      },
      {
        component: 'https://example.com',
        code: 'ICON_UPDATE_FAILED',
        count: 1,
      },
      {
        component: 'toolbar-icon',
        code: 'ICON_UPDATE_FAILED',
        count: -3,
      },
      {
        component: 'toolbar-icon',
        code: 'ICON_UPDATE_FAILED',
        count: 1.5,
      },
      null,
      'text',
    ]

    expect(sanitizeDiagnosticErrors(reply)).toEqual([
      {
        component: 'clipboard',
        code: 'CLIPBOARD_READ_FAILED',
        count: 2,
      },
    ])
  })

  it('returns nothing for a reply that is not a list', () => {
    expect(sanitizeDiagnosticErrors(undefined)).toEqual([])
    expect(sanitizeDiagnosticErrors({ component: 'clipboard' })).toEqual([])
  })
})
