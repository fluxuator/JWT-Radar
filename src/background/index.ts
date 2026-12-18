import { Temporal } from 'temporal-polyfill'

import { SYSTEM_DARK_KEY } from '../lib/appearance'
import { CleanupOutcome, PENDING_KEY, PendingCleanup } from '../lib/clipboard-cleanup'
import { diagnosticSnapshot, recordDiagnostic } from '../lib/diagnostic-errors'
import { DiagnosticsResponse, Message } from '../lib/messages'
import { getPrefs } from '../lib/prefs'
import { effectiveRelatedBySite, RelatedRangeMap } from '../lib/related'
import { sitesWithNewRelatedHosts } from '../lib/related-changes'

import { grantedPatterns } from './access'
import { CLEANUP_ALARM, disarmCleanup, runCleanup, scheduleCleanup } from './clipboard'
import { handleExpiryAlarm, renderTab } from './icon'
import { runQuickCopy } from './quick-copy'
import { markOpenTabs, reconcile } from './reconcile'
import { handleCandidates, handleRequest, readerStatus } from './recorder'
import { continueAfterRestart, restartForRequestReader } from './restart'
import { clearCopiedFromSettings } from './settings-clear'
import { handleTabRemoved, handleTabUpdated } from './tab-lifecycle'
import { clearEverything, listTokens, removeToken, renderAll } from './tab-tokens'

/**
 * The service worker entry. It only wires Chrome events to the modules next to it, so each behaviour can be tested
 * there without Chrome. Keep logic out of this file.
 */

const now = (): number => Temporal.Now.instant().epochMilliseconds

/** When this service worker started. Its error counters cover the time since then only. */
const startedAtMs = now()

// ---- token intake ----

// Chrome only dispatches these events for hosts the user granted (optional_host_permissions).
chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    void handleRequest(details).catch(() => recordDiagnostic('request-reader', 'REQUEST_HANDLING_FAILED'))
  },
  { urls: ['http://*/*', 'https://*/*'] },
  ['requestHeaders']
)

// ---- messages from content script, popup and DevTools panel ----

chrome.runtime.onMessage.addListener((message: Message, sender, sendResponse) => {
  if (message.type === 'candidates') {
    void handleCandidates(message, sender).catch(() => recordDiagnostic('page-reader', 'CANDIDATE_HANDLING_FAILED'))

    return false
  }
  if (message.type === 'list-tokens') {
    void listTokens(message.tabId).then(sendResponse)

    return true
  }
  if (message.type === 'remove-token') {
    void removeToken(message.tabId, message.token).then(() => sendResponse({ ok: true }))

    return true
  }
  if (message.type === 'clear-tokens') {
    void clearEverything().then(() => sendResponse({ ok: true }))

    return true
  }
  if (message.type === 'clear-copied-token') {
    void clearCopiedFromSettings(sender, runCleanupAndRefresh).then(sendResponse)

    return true
  }
  if (message.type === 'reader-status') {
    void readerStatus(sender).then(sendResponse)

    return true
  }
  if (message.type === 'diagnostics') {
    const response: DiagnosticsResponse = { errors: diagnosticSnapshot(), uptimeMs: now() - startedAtMs }

    sendResponse(response)

    return false
  }
  // Last message type left in the union, so no check is needed.
  void scheduleCleanup(message.token, message.tabId, { origin: message.origin, copyId: message.copyId })
    .then(() => renderTab(message.tabId))
    .catch(() => undefined)

  return false
})

// Preference changes (quick copy, token count, pause) update the toolbar right away, from any page.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') {
    return
  }

  const relevant = ['showTokenCount', 'pausedOrigins', 'animateOnDetection', 'theme', SYSTEM_DARK_KEY]

  if (relevant.some((key) => key in changes)) {
    void renderAll().catch(() => undefined)
  }
})

// Clipboard cleanup survives service worker restarts: the alarm wakes the worker, and the deadline lives in storage.
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === CLEANUP_ALARM) {
    void runCleanupAndRefresh().catch(() => undefined)
  }

  void handleExpiryAlarm(alarm.name).catch(() => undefined)
})

/** Runs the cleanup, then redraws the tab it belonged to, so the toolbar icon is current. */
async function runCleanupAndRefresh(): Promise<CleanupOutcome> {
  const stored = await chrome.storage.session.get(PENDING_KEY)
  const tabId = (stored[PENDING_KEY] as PendingCleanup | undefined)?.tabId
  const outcome = await runCleanup()

  if (tabId !== undefined) {
    await renderTab(tabId)
  }

  return outcome
}

// A new related host is read only from requests sent after it was allowed, so open pages of its site need a reload.
// Settings saves the host after Chrome granted it, so this runs once the host is both granted and listed.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !('relatedOrigins' in changes || 'relatedRanges' in changes)) {
    return
  }

  // Compares effective origins per site, so a new port inside a range marks the tabs just like a new single host.
  void (async () => {
    const current = await getPrefs()
    const before = effectiveRelatedBySite(
      'relatedOrigins' in changes
        ? ((changes.relatedOrigins.oldValue as Record<string, string[]> | undefined) ?? {})
        : current.relatedOrigins,
      'relatedRanges' in changes
        ? ((changes.relatedRanges.oldValue as RelatedRangeMap | undefined) ?? {})
        : current.relatedRanges
    )
    const after = effectiveRelatedBySite(current.relatedOrigins, current.relatedRanges)
    const sites = sitesWithNewRelatedHosts(before, after)

    if (sites.length > 0) {
      await markOpenTabs(sites)
    }
  })().catch(() => undefined)
})

// Turning auto-clear off stops tracking at once. Clear tokens does not touch this, so a pending cleanup survives it.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'autoClearClipboard' in changes && changes.autoClearClipboard.newValue === false) {
    void disarmCleanup().catch(() => undefined)
  }
})

// ---- keyboard commands: Quick Copy, the two clear commands. The toolbar click opens the popup (default_popup). ----

chrome.commands.onCommand.addListener((command) => {
  if (command === 'quick-copy') {
    void runQuickCopy().catch(() => undefined)
  }
  if (command === 'clear-detected-tokens') {
    void clearEverything().catch(() => undefined)
  }
  if (command === 'clear-copied-token') {
    void runCleanupAndRefresh().catch(() => undefined)
  }
})

// ---- tab lifecycle: origin changes clear tokens, closing a tab clears everything ----

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  void handleTabUpdated(tabId, changeInfo, tab).catch(() => undefined)
})

chrome.tabs.onRemoved.addListener((tabId) => {
  void handleTabRemoved(tabId).catch(() => undefined)
})

// ---- permissions: granted and revoked sites, including changes made in Chrome settings ----

/** Whether this worker started with any host access. One that started without it gets no webRequest events. */
const startedWithHosts = grantedPatterns().then((origins) => origins.length > 0)

chrome.permissions.onAdded.addListener((changed) => {
  const added = changed.origins ?? []

  void reconcileOrRecord(added).then(async () => {
    if (added.length > 0 && !(await startedWithHosts)) {
      await restartForRequestReader().catch(() => recordDiagnostic('request-reader', 'RESTART_FAILED'))
    }
  })
})

chrome.permissions.onRemoved.addListener((changed) => {
  void reconcileOrRecord(changed.origins ?? [])
})

/** Runs one reconcile at a time, so a start and a permission change do not register the same script twice. */
let reconciling = Promise.resolve()

/** Syncs the content scripts and keeps a failure as a counter, so a support report can show it. */
function reconcileOrRecord(changedPatterns: string[] = []): Promise<void> {
  reconciling = reconciling
    .then(() => reconcile(changedPatterns))
    .catch(() => recordDiagnostic('content-scripts', 'CONTENT_SCRIPT_SYNC_FAILED'))

  return reconciling
}

// ---- install and startup ----

chrome.runtime.onInstalled.addListener(() => {
  void reconcileOrRecord()
})

chrome.runtime.onStartup.addListener(() => {
  void reconcileOrRecord()
})

// After the restart above, pages of allowed sites still run the old content script, which lost its connection.
// Treating every grant as new injects a fresh one into them.
void continueAfterRestart(async () => reconcileOrRecord(await grantedPatterns())).catch(() =>
  recordDiagnostic('request-reader', 'RESTART_FAILED')
)
