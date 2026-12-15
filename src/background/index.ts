import { Temporal } from 'temporal-polyfill'

import { REDUCED_MOTION_KEY, SYSTEM_DARK_KEY } from '../lib/appearance'
import { PENDING_KEY, PendingCleanup } from '../lib/clipboard-cleanup'
import { diagnosticSnapshot, recordDiagnostic } from '../lib/diagnostic-errors'
import { parseJwt } from '../lib/jwt'
import { isPausedFor, isWithinPattern } from '../lib/match-pattern'
import { DiagnosticsResponse, Message, ReaderStatus, TabTokensResponse } from '../lib/messages'
import { originOf, originPattern } from '../lib/origin'
import { diffContentScripts, scriptIdFor } from '../lib/permission-sync'
import { getPrefs, Prefs, setPrefs } from '../lib/prefs'
import { withinRetention } from '../lib/retention'
import { addToken, isRecentDuplicate, sortForDisplay, TokenSource } from '../lib/token-store'

import { CLEANUP_ALARM, disarmCleanup, isIconStepAlarm, runCleanup, scheduleCleanup } from './clipboard'
import { clearTabRuntime, isAuthorized, isCopyActive, renderTab, scanner } from './icon'
import { runQuickCopy } from './quick-copy'
import { continueAfterRestart, restartForRequestReader } from './restart'
import {
  clearAllTabs,
  clearNeedsReload,
  clearReloadMarkOnLoad,
  getTab,
  markNeedsReload,
  needsReload,
  removeTab,
  serialize,
  setTab,
  TabState,
} from './session'
import { clearCopiedFromSettings } from './settings-clear'

const now = (): number => Temporal.Now.instant().epochMilliseconds

// ---- allowed origins: Chrome's permission list is the source of truth, this is only a cache ----

/** Per-origin answer from chrome.permissions.contains. Cleared whenever the permission list changes. */
const allowedCache = new Map<string, boolean>()

/** When this service worker started. Its error counters cover the time since then only. */
const startedAtMs = now()

/** Overlapping grants count: a wildcard grant allows every subdomain it covers. */
async function isAllowedOrigin(origin: string): Promise<boolean> {
  const cached = allowedCache.get(origin)

  if (cached !== undefined) {
    return cached
  }

  const value = await isAuthorized(origin)

  allowedCache.set(origin, value)

  return value
}

async function grantedPatterns(): Promise<string[]> {
  const { origins = [] } = await chrome.permissions.getAll()

  return origins
}

// ---- token recording ----

async function maybeStartScan(tabId: number): Promise<void> {
  const prefs = await getPrefs()

  if (prefs.animateOnDetection && !isCopyActive(tabId)) {
    // Reduced motion: the radar sweep is skipped, the static icon still shows the state.
    if (!(await reducedMotion())) {
      scanner.start(tabId)
    }
  }
}

async function reducedMotion(): Promise<boolean> {
  return (await chrome.storage.local.get(REDUCED_MOTION_KEY))[REDUCED_MOTION_KEY] === true
}

async function recordToken(
  tabId: number,
  origin: string,
  token: string,
  source: TokenSource,
  name?: string
): Promise<void> {
  // Paused sites are still allowed, but nothing is read from them until monitoring resumes.
  if (isPausedFor((await getPrefs()).pausedOrigins, origin)) {
    return
  }
  await serialize(async () => {
    const previous = await getTab(tabId)
    const base: TabState = previous?.origin === origin ? previous : { origin, tokens: [] }

    // A burst of requests with the same token changes nothing visible: skip the write and the toolbar update.
    if (isRecentDuplicate(base.tokens, token, source, now())) {
      return
    }

    const before = base.tokens.length
    const retention = (await getPrefs()).tokenRetentionMs
    const tokens = addToken(withinRetention(base.tokens, now(), retention), token, source, now(), name)

    await setTab(tabId, { origin, tokens })
    if (before === 0) {
      await maybeStartScan(tabId)
    }
    await renderTab(tabId)
  })
}

// Chrome only dispatches these events for hosts the user granted (optional_host_permissions).
// The check below is the application-level filter: both the page and the request host must be allowed.
chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    void handleRequest(details).catch(() => recordDiagnostic('request-reader', 'REQUEST_HANDLING_FAILED'))
  },
  { urls: ['http://*/*', 'https://*/*'] },
  ['requestHeaders']
)

async function handleRequest(details: chrome.webRequest.OnBeforeSendHeadersDetails): Promise<void> {
  if (details.tabId < 0) {
    return
  }

  const header = details.requestHeaders?.find((item) => item.name.toLowerCase() === 'authorization')?.value
  const bearer = header ? /^Bearer\s+(\S+)$/i.exec(header.trim()) : null
  const parsed = bearer ? parseJwt(bearer[1]) : null

  if (!parsed) {
    return
  }

  const requestOrigin = originOf(details.url)
  const initiatorOrigin = originOf(details.initiator)
  const tabOrigin = await tabOriginFor(details)

  if (!requestOrigin || !tabOrigin) {
    return
  }
  // The request host, the tab's page and the frame that sent it (when known) must all be allowed.
  if (
    !(await isAllowedOrigin(requestOrigin)) ||
    !(await isAllowedOrigin(tabOrigin)) ||
    (initiatorOrigin !== null && !(await isAllowedOrigin(initiatorOrigin)))
  ) {
    return
  }
  // Tokens belong to the tab's top-level page. Recording under an iframe's origin would replace the tab's list.
  await recordToken(details.tabId, tabOrigin, parsed.raw, 'header')
}

/** Origin of the page the request belongs to. A main-frame request is the page itself, which may not be committed yet. */
async function tabOriginFor(details: chrome.webRequest.OnBeforeSendHeadersDetails): Promise<string | null> {
  if (details.type === 'main_frame') {
    return originOf(details.url)
  }
  try {
    return originOf((await chrome.tabs.get(details.tabId)).url)
  } catch {
    return null
  }
}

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
  void scheduleCleanup(message.token, message.tabId)
    .then(() => renderTab(message.tabId))
    .catch(() => undefined)

  return false
})

/** The content script reads page storage only while this is true: allowed and not paused. */
async function readerStatus(sender: chrome.runtime.MessageSender): Promise<ReaderStatus> {
  const origin = originOf(sender.tab?.url)

  if (origin === null || !(await isAuthorized(origin))) {
    return { reading: false }
  }

  return { reading: !isPausedFor((await getPrefs()).pausedOrigins, origin) }
}

async function handleCandidates(
  message: Extract<Message, { type: 'candidates' }>,
  sender: chrome.runtime.MessageSender
): Promise<void> {
  const tabId = sender.tab?.id
  const origin = originOf(sender.url)

  if (tabId === undefined || !origin || !(await isAllowedOrigin(origin))) {
    return
  }
  for (const [index, value] of message.values.entries()) {
    const parsed = parseJwt(value)

    if (parsed) {
      await recordToken(tabId, origin, parsed.raw, message.source, message.names?.[index])
    }
  }
}

async function listTokens(tabId: number): Promise<TabTokensResponse> {
  let tab: chrome.tabs.Tab | undefined

  try {
    tab = await chrome.tabs.get(tabId)
  } catch {
    tab = undefined
  }

  const origin = originOf(tab?.url)
  // Stored tab state and preferences are independent reads, so they are fetched together.
  const [state, prefs, reloadNeeded] = await Promise.all([getTab(tabId), getPrefs(), needsReload(tabId)])
  const authorized = origin !== null && (await isAuthorized(origin))
  const paused = origin !== null && isPausedFor(prefs.pausedOrigins, origin)
  const tokens =
    authorized && !paused && state?.origin === origin
      ? sortForDisplay(withinRetention(state.tokens, now(), prefs.tokenRetentionMs)).map((record) => ({
          ...record,
          names: record.names ?? [],
        }))
      : []

  return { authorized, paused, origin, needsReload: reloadNeeded, tokens }
}

async function renderAll(): Promise<void> {
  const tabs = await chrome.tabs.query({})

  // Each tab has its own toolbar icon, so the redraws do not depend on each other.
  await Promise.all(tabs.flatMap((tab) => (tab.id === undefined ? [] : [renderTab(tab.id)])))
}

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
  if (isIconStepAlarm(alarm.name)) {
    void refreshCleanupIcon().catch(() => undefined)
  }
})

/** Runs the cleanup, then redraws the tab it belonged to, so the ring goes away. */
async function runCleanupAndRefresh(): Promise<void> {
  const stored = await chrome.storage.session.get(PENDING_KEY)
  const tabId = (stored[PENDING_KEY] as PendingCleanup | undefined)?.tabId

  await runCleanup()
  if (tabId !== undefined) {
    await renderTab(tabId)
  }
}

/** Redraws the ring for the tab that holds the pending copy. Runs on each step alarm. */
async function refreshCleanupIcon(): Promise<void> {
  const stored = await chrome.storage.session.get(PENDING_KEY)
  const pending = stored[PENDING_KEY] as PendingCleanup | undefined

  if (pending) {
    await renderTab(pending.tabId)
  }
}

// Turning auto-clear off stops tracking at once. Clear tokens does not touch this, so a pending cleanup survives it.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'autoClearClipboard' in changes && changes.autoClearClipboard.newValue === false) {
    void disarmCleanup().catch(() => undefined)
  }
})

async function clearEverything(): Promise<void> {
  await clearAllTabs()

  const tabs = await chrome.tabs.query({})

  // Runtime state is dropped at once, then each tab's icon is redrawn in parallel.
  await Promise.all(
    tabs.flatMap((tab) => {
      if (tab.id === undefined) {
        return []
      }
      clearTabRuntime(tab.id)

      return [renderTab(tab.id)]
    })
  )
}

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
  // Chrome hides the URL of tabs we have no host access to, so status events matter too.
  if (changeInfo.url === undefined && changeInfo.status === undefined) {
    return
  }
  void serialize(async () => {
    if (changeInfo.url !== undefined) {
      scanner.cancel(tabId)
    }
    await clearReloadMarkOnLoad(tabId, changeInfo.status)

    const state = await getTab(tabId)
    // A hidden URL gives origin null, which never matches a recorded origin, so tokens are cleared.
    const origin = originOf(tab.url)

    if (state && state.origin !== origin) {
      await removeTab(tabId)
      clearTabRuntime(tabId)
    }
    await renderTab(tabId)
  }).catch(() => undefined)
})

chrome.tabs.onRemoved.addListener((tabId) => {
  clearTabRuntime(tabId)
  void serialize(async () => {
    await removeTab(tabId)
    await clearNeedsReload(tabId)
  }).catch(() => undefined)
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

/**
 * Brings content scripts, stored preferences and open tabs in line with Chrome's grants.
 * Grants are match patterns (for example https://*.example.com/*), so there is one script per grant.
 */
async function reconcile(changedPatterns: string[] = []): Promise<void> {
  allowedCache.clear()

  // Both reads are independent: the granted patterns and the scripts already registered.
  const [grants, registered] = await Promise.all([grantedPatterns(), chrome.scripting.getRegisteredContentScripts()])
  const diff = diffContentScripts(
    registered.map((script) => script.id),
    grants
  )

  if (diff.unregister.length > 0) {
    await chrome.scripting.unregisterContentScripts({ ids: diff.unregister.map(scriptIdFor) })
  }
  if (diff.register.length > 0) {
    await chrome.scripting.registerContentScripts(
      diff.register.map((pattern) => ({
        id: scriptIdFor(pattern),
        matches: [pattern],
        js: ['content.js'],
        runAt: 'document_idle',
        persistAcrossSessions: true,
      }))
    )
  }

  const prefs = await getPrefs()

  await setPrefs({
    relatedOrigins: pruneRelated(prefs, grants),
    // A pause survives as long as some grant still covers it.
    pausedOrigins: prefs.pausedOrigins.filter((entry) => grants.some((grant) => isWithinPattern(entry, grant))),
  })

  const added = changedPatterns.filter((pattern) => grants.includes(pattern))
  const tabs = await chrome.tabs.query({})

  for (const tab of tabs) {
    if (tab.id === undefined) {
      continue
    }

    const origin = originOf(tab.url)

    if (origin && added.some((pattern) => isWithinPattern(origin, pattern))) {
      // Content scripts registered now run on the next navigation, so inject into the open page too. Requests the
      // page made before are lost, so the tab is marked until it loads again.
      await markNeedsReload(tab.id)
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }).catch(() => undefined)
    }

    const state = await getTab(tab.id)

    // Tokens go only when no grant covers the tab any more. An overlapping grant keeps monitoring alive.
    if (state && !(await isAllowedOrigin(state.origin))) {
      await serialize(() => removeTab(tab.id as number))
      clearTabRuntime(tab.id)
    }
    await renderTab(tab.id)
  }
}

/** Drops related-host entries whose site or host is no longer granted. */
function pruneRelated(prefs: Prefs, grants: string[]): Record<string, string[]> {
  const pruned: Record<string, string[]> = {}

  for (const [site, related] of Object.entries(prefs.relatedOrigins)) {
    if (!grants.includes(site)) {
      continue
    }

    const kept = related.filter((origin) => grants.includes(originPattern(origin)))

    if (kept.length > 0) {
      pruned[site] = kept
    }
  }

  return pruned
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
