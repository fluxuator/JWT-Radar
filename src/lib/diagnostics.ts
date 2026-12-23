import { DiagnosticError } from './diagnostic-errors'
import { Prefs } from './prefs'

/**
 * The support report. It is built only from the typed fields below, so nothing else can reach it. Every field is a
 * number, a boolean, a value from a fixed set, or a short text that passes `safeText`. A missing value is null and
 * is printed as "Unavailable".
 */

export const DIAGNOSTIC_APIS = [
  'webRequest',
  'scripting',
  'alarms',
  'offscreen',
  'storage.session',
  'permissions',
  'OffscreenCanvas',
] as const

export type DiagnosticApi = (typeof DIAGNOSTIC_APIS)[number]

/** The only settings that reach the report. The site lists in Prefs are deliberately not part of it. */
export type DiagnosticPrefs = Pick<
  Prefs,
  | 'animateOnDetection'
  | 'showTokenCount'
  | 'quickCopyFeedback'
  | 'theme'
  | 'autoClearClipboard'
  | 'clipboardTimeoutMs'
  | 'tokenRetentionMs'
>

export interface DiagnosticsInput {
  extensionVersion: string | null
  manifestVersion: number | null
  /** For example "Chrome 131.0.6778.86". */
  browser: string | null
  operatingSystem: string | null
  architecture: string | null
  /** null: the service worker did not answer. */
  serviceWorker: { uptimeMs: number } | null
  apis: Record<DiagnosticApi, boolean | null>
  clipboardRead: boolean | null
  clipboardWrite: boolean | null
  /** Counts only. Never the sites themselves. */
  sites: {
    allowed: number
    active: number
    paused: number
  } | null
  prefs: DiagnosticPrefs | null
  /** null: unavailable because the service worker did not answer. */
  errors: DiagnosticError[] | null
}

const UNAVAILABLE = 'Unavailable'
const SAFE_TEXT = /^[A-Za-z0-9 _.()+/-]{1,40}$/

/** Short descriptive text such as a browser version. Anything that looks like more than that is dropped. */
export function safeText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()

  // A dot-separated run of base64url text is how a JWT looks, and a slash pair or colon is a URL. Neither is a
  // version string.
  if (!SAFE_TEXT.test(text) || text.includes('//') || /eyJ/.test(text)) {
    return null
  }

  return text
}

const text = (value: string | null): string => value ?? UNAVAILABLE
const count = (value: number | null | undefined): string =>
  typeof value === 'number' && Number.isFinite(value) ? String(Math.max(0, Math.trunc(value))) : UNAVAILABLE
const flag = (value: boolean | null, yes: string, no: string): string =>
  value === null ? UNAVAILABLE : value ? yes : no
const onOff = (value: boolean | undefined): string => (value === undefined ? UNAVAILABLE : value ? 'on' : 'off')

function minutes(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 60_000))

  return total < 1 ? 'less than a minute' : `${total} min`
}

function retentionText(value: DiagnosticPrefs['tokenRetentionMs']): string {
  return value === null ? 'until the browser session ends' : `${Math.round(value / 60_000)} min`
}

export function buildDiagnostics(input: DiagnosticsInput): string {
  const { prefs, sites } = input
  const lines: string[] = [
    'JWT Radar diagnostics',
    'Created by you on request. Nothing was sent anywhere.',
    '',
    'Extension',
    `  Version: ${text(safeText(input.extensionVersion))}`,
    `  Manifest version: ${count(input.manifestVersion)}`,
    '',
    'Browser',
    `  Name and version: ${text(safeText(input.browser))}`,
    `  Operating system: ${text(safeText(input.operatingSystem))}`,
    `  Architecture: ${text(safeText(input.architecture))}`,
    '',
    'Service worker',
    `  Status: ${input.serviceWorker ? 'Responding' : 'Not responding'}`,
    `  Running for: ${input.serviceWorker ? minutes(input.serviceWorker.uptimeMs) : UNAVAILABLE}`,
    '',
    'Browser APIs',
    ...DIAGNOSTIC_APIS.map((api) => `  ${api}: ${flag(input.apis[api] ?? null, 'available', 'missing')}`),
    '',
    'Permissions',
    `  Clipboard read: ${flag(input.clipboardRead, 'granted', 'not granted')}`,
    `  Clipboard write: ${flag(input.clipboardWrite, 'granted', 'not granted')}`,
    '',
    'Websites',
    `  Allowed: ${count(sites?.allowed)}`,
    `  Active: ${count(sites?.active)}`,
    `  Paused: ${count(sites?.paused)}`,
    '',
    'Detection',
    '  Sources: Authorization header, local storage, session storage, cookies',
    `  Token retention: ${prefs ? retentionText(prefs.tokenRetentionMs) : UNAVAILABLE}`,
    `  Radar animation: ${onOff(prefs?.animateOnDetection)}`,
    `  Token count badge: ${onOff(prefs?.showTokenCount)}`,
    `  Quick Copy feedback: ${onOff(prefs?.quickCopyFeedback)}`,
    `  Theme: ${prefs ? prefs.theme : UNAVAILABLE}`,
    '',
    'Clipboard auto-clear',
    `  Auto-clear: ${onOff(prefs?.autoClearClipboard)}`,
    `  Timeout: ${prefs ? `${prefs.clipboardTimeoutMs / 1000} s` : UNAVAILABLE}`,
    '',
    'Errors since the service worker started',
  ]

  if (input.errors === null) {
    lines.push(`  ${UNAVAILABLE}: the service worker did not answer.`)
  } else if (input.errors.length === 0) {
    lines.push('  None recorded.')
  } else {
    for (const error of input.errors) {
      lines.push(`  ${error.code} (${error.component}): ${error.count}`)
    }
  }
  lines.push(
    '  Counters are kept in memory and start again whenever Chrome restarts the service worker.',
    '',
    'This report has no tokens, website addresses, cookies or page content.'
  )

  return lines.join('\n')
}
