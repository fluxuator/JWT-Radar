/**
 * A small in-memory counter of internal failures, for the support report. It lives in the service worker only:
 * nothing is written to storage, and Chrome restarting the worker starts it again from zero. It stores a fixed
 * component, a fixed code and a count. No message, URL, token or other context ever enters it.
 */

export const DIAGNOSTIC_COMPONENTS = [
  'content-scripts',
  'toolbar-icon',
  'request-reader',
  'page-reader',
  'clipboard',
  'popup',
] as const

export const DIAGNOSTIC_CODES = [
  'CONTENT_SCRIPT_SYNC_FAILED',
  'ICON_UPDATE_FAILED',
  'REQUEST_HANDLING_FAILED',
  'CANDIDATE_HANDLING_FAILED',
  'CLIPBOARD_READ_FAILED',
  'RESTART_FAILED',
  'OPEN_FAILED',
] as const

export type DiagnosticComponent = (typeof DIAGNOSTIC_COMPONENTS)[number]
export type DiagnosticCode = (typeof DIAGNOSTIC_CODES)[number]

export interface DiagnosticError {
  component: DiagnosticComponent
  code: DiagnosticCode
  count: number
}

/** At most this many distinct component and code pairs are kept, and a count stops growing at the cap. */
export const MAX_DIAGNOSTIC_ENTRIES = 16
export const MAX_DIAGNOSTIC_COUNT = 999

const counts = new Map<string, DiagnosticError>()

export function recordDiagnostic(component: DiagnosticComponent, code: DiagnosticCode): void {
  const key = `${component}:${code}`
  const entry = counts.get(key)

  if (entry) {
    entry.count = Math.min(entry.count + 1, MAX_DIAGNOSTIC_COUNT)

    return
  }
  if (counts.size >= MAX_DIAGNOSTIC_ENTRIES) {
    return
  }
  counts.set(key, {
    component,
    code,
    count: 1,
  })
}

/** A copy, so the caller cannot change the counters. */
export function diagnosticSnapshot(): DiagnosticError[] {
  return [...counts.values()].map((entry) => ({ ...entry }))
}

/** What a service worker restart does. Also used by tests. */
export function resetDiagnostics(): void {
  counts.clear()
}

/** Keeps only entries that match the allowlist. A reply from another context is never trusted as typed. */
export function sanitizeDiagnosticErrors(value: unknown): DiagnosticError[] {
  if (!Array.isArray(value)) {
    return []
  }

  const clean: DiagnosticError[] = []

  for (const item of value.slice(0, MAX_DIAGNOSTIC_ENTRIES)) {
    const entry = item as Partial<DiagnosticError> | null

    if (
      entry !== null &&
      typeof entry === 'object' &&
      (DIAGNOSTIC_COMPONENTS as readonly unknown[]).includes(entry.component) &&
      (DIAGNOSTIC_CODES as readonly unknown[]).includes(entry.code) &&
      Number.isInteger(entry.count) &&
      (entry.count as number) > 0
    ) {
      clean.push({
        component: entry.component as DiagnosticComponent,
        code: entry.code as DiagnosticCode,
        count: Math.min(entry.count as number, MAX_DIAGNOSTIC_COUNT),
      })
    }
  }

  return clean
}
