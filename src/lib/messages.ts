import { CleanupOutcome, CopyOrigin } from './clipboard-cleanup'
import { DiagnosticError } from './diagnostic-errors'
import { TokenSource } from './token-store'

/** Messages between the content script, background, popup and DevTools panel. */
export type Message =
  /** names[i] is the storage key or cookie name of values[i], when known. */
  | {
      type: 'candidates'
      source: 'local-storage' | 'session-storage' | 'cookie'
      values: string[]
      names?: string[]
    }
  | { type: 'list-tokens'; tabId: number }
  | { type: 'clear-tokens' }
  | {
      type: 'remove-token'
      tabId: number
      token: string
    }
  /** Asked by the Settings page: the same action as the Clear copied token shortcut. */
  | { type: 'clear-copied-token' }
  /** Asked by the content script before it reads page storage. Fails closed. */
  | { type: 'reader-status' }
  /** Asked by the Settings page for the support report. The answer holds counters only. */
  | { type: 'diagnostics' }
  /** Sent by a popup or DevTools panel after its copy succeeded, so the background can schedule clipboard cleanup. */
  | {
      type: 'copied-token'
      token: string
      tabId: number
      origin?: CopyOrigin
      copyId?: string
    }

/** Answer to clear-copied-token. `ok` is false when the request did not come from the Settings page. */
export interface ClearCopiedResponse {
  ok: boolean
  outcome?: CleanupOutcome
}

export interface DiagnosticsResponse {
  errors: DiagnosticError[]
  /** How long this service worker has been running. */
  uptimeMs: number
}

export interface ReaderStatus {
  reading: boolean
}

export interface TokenListItem {
  token: string
  sources: TokenSource[]
  names: string[]
  firstSeen: number
  lastSeen: number
}

export interface TabTokensResponse {
  authorized: boolean
  /** Allowed but monitoring is paused for this site. */
  paused: boolean
  origin: string | null
  /** The tab is not an HTTP or HTTPS page, so detection can never run there (same rule as the popup). */
  unsupported: boolean
  /** Allowed after the page was opened and not reloaded since, so earlier requests were not seen. */
  needsReload: boolean
  /** The user cleared this tab's tokens and no new token has arrived since. */
  cleared: boolean
  tokens: TokenListItem[]
}
