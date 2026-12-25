import { isPausedFor } from '@fluxuator/plugwright/lib'

import { sanitizeDiagnosticErrors } from '../lib/diagnostic-errors'
import { DIAGNOSTIC_APIS, DiagnosticApi, DiagnosticsInput } from '../lib/diagnostics'
import { DiagnosticsResponse, Message } from '../lib/messages'
import { getPrefs } from '../lib/prefs'

/** How long the Settings page waits for the service worker before it reports it as not responding. */
export const WORKER_REPLY_TIMEOUT_MS = 2000

/** One read that may fail: a failure is a missing value in the report, never an error for the user. */
async function attempt<T>(read: () => Promise<T> | T): Promise<T | null> {
  try {
    return await read()
  } catch {
    return null
  }
}

/** The first value that is a non-empty text, so an empty platform string falls through to the next source. */
function firstText(...values: (string | null | undefined)[]): string | null {
  return values.find((value): value is string => typeof value === 'string' && value !== '') ?? null
}

function hasApi(name: DiagnosticApi): boolean | null {
  try {
    if (name === 'OffscreenCanvas') {
      return typeof OffscreenCanvas !== 'undefined'
    }

    const parts = name.split('.')
    let target: unknown = chrome

    for (const part of parts) {
      target = (target as Record<string, unknown> | undefined)?.[part]
    }

    return target !== undefined && target !== null
  } catch {
    return null
  }
}

interface UserAgentData {
  platform?: string
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>
}

async function askWorker(): Promise<DiagnosticsResponse | null> {
  const message: Message = { type: 'diagnostics' }
  let timer: ReturnType<typeof setTimeout> | undefined
  const reply = await Promise.race([
    attempt(() => chrome.runtime.sendMessage<Message, DiagnosticsResponse | undefined>(message)),
    new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), WORKER_REPLY_TIMEOUT_MS)
    }),
  ]).finally(() => clearTimeout(timer))

  if (reply === null || reply === undefined || typeof reply.uptimeMs !== 'number') {
    return null
  }

  return reply
}

/** Reads every allowed field. Site names and permission patterns are counted here and never leave this function. */
export async function collectDiagnostics(): Promise<DiagnosticsInput> {
  const [
    manifest,
    prefs,
    permissions,
    clipboardRead,
    clipboardWrite,
    worker,
    architecture,
    userAgent,
    uaPlatform,
    platform,
  ] = await Promise.all([
    attempt(() => chrome.runtime.getManifest()),
    attempt(() => getPrefs()),
    attempt(() => chrome.permissions.getAll()),
    attempt(() => chrome.permissions.contains({ permissions: ['clipboardRead'] })),
    attempt(() => chrome.permissions.contains({ permissions: ['clipboardWrite'] })),
    askWorker(),
    attempt(
      async () =>
        (
          await (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData?.getHighEntropyValues?.([
            'architecture',
          ])
        )?.architecture ?? null
    ),
    attempt(() => navigator.userAgent),
    attempt(() => (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData?.platform),
    attempt(() => navigator.platform),
  ])
  const chromeVersion = /Chrome\/(\d+(?:\.\d+){0,3})/.exec(userAgent ?? '')?.[1]
  const grants = permissions?.origins
  const operatingSystem = firstText(uaPlatform, platform)

  return {
    extensionVersion: manifest?.version ?? null,
    manifestVersion: manifest?.manifest_version ?? null,
    browser: chromeVersion ? `Chrome ${chromeVersion}` : null,
    operatingSystem,
    architecture: architecture ?? null,
    serviceWorker: worker ? { uptimeMs: worker.uptimeMs } : null,
    apis: Object.fromEntries(DIAGNOSTIC_APIS.map((name) => [name, hasApi(name)])) as DiagnosticsInput['apis'],
    clipboardRead,
    clipboardWrite,
    sites:
      grants && prefs
        ? {
            allowed: grants.length,
            active: grants.filter((grant) => !isPausedFor(prefs.pausedOrigins, grant)).length,
            // Counted from the grants, so a stale pause entry cannot make Active and Paused add up to more than Allowed.
            paused: grants.filter((grant) => isPausedFor(prefs.pausedOrigins, grant)).length,
          }
        : null,
    prefs: prefs
      ? {
          animateOnDetection: prefs.animateOnDetection,
          showTokenCount: prefs.showTokenCount,
          quickCopyFeedback: prefs.quickCopyFeedback,
          theme: prefs.theme,
          autoClearClipboard: prefs.autoClearClipboard,
          clipboardTimeoutMs: prefs.clipboardTimeoutMs,
          tokenRetentionMs: prefs.tokenRetentionMs,
        }
      : null,
    errors: worker ? sanitizeDiagnosticErrors(worker.errors) : null,
  }
}
