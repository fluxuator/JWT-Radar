/**
 * A service worker that starts while the extension has no host access gets no webRequest events, even for hosts
 * granted later in its life. Adding the listener again does not help, a new worker does. So after the first grant
 * the extension reloads itself once. Reloading closes extension pages, so Settings is reopened where it was.
 *
 * FIXME: this works around Chrome behaviour, not a bug in this extension (seen in December 2026, not reported to
 * Chromium yet). On a fresh install all hosts are optional and none is granted, so Chrome logs "You
 * need to request host permissions in the manifest file in order to be notified about requests from the webRequest
 * API." when the listener is added. After a site is granted, the same worker still receives no events, also for a
 * listener added after the grant. A worker that started with at least one grant sees later grants at once.
 * Remove this module and its calls in index.ts when Chrome fixes it. To check: fresh install, grant one site,
 * then without stopping the worker load a page of that site that sends an Authorization header. If a listener in
 * the worker console sees the request, the workaround is no longer needed.
 */

import { recordDiagnostic } from '../lib/diagnostic-errors'
import { takePopupGrant } from '../lib/popup-grant'
import { SITE_ADDED_HASH } from '../lib/site-added'

import { openPopupOrRecord, reopenPopupAfterGrant } from './reopen-popup'

export const RESTART_KEY = 'requestReaderRestart'

const SETTINGS_PATH = 'options.html'

interface RestartNote {
  settings?: { windowId: number; index: number }
  /** The grant came from the popup, which the restart closed. Open it again. */
  popup?: true
}

/** What the new worker should do after a restart that followed restartForRequestReader. */
export interface RestartOutcome {
  openPopup: boolean
}

/** Saves where Settings is open, then reloads the extension. */
export async function restartForRequestReader(): Promise<void> {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.TAB],
    documentUrls: [chrome.runtime.getURL(SETTINGS_PATH)],
  })
  const settings = contexts.find((context) => context.tabId >= 0)
  const note: RestartNote = {}

  if (settings) {
    const tab = await chrome.tabs.get(settings.tabId)

    note.settings = { windowId: settings.windowId, index: tab.index }
  }
  // Settings can be open while the popup asks for the grant. Both come back: Settings where it was, the popup on top.
  if (await takePopupGrant()) {
    note.popup = true
  }
  await chrome.storage.local.set({ [RESTART_KEY]: note })
  chrome.runtime.reload()
}

/** Runs at worker start. Returns null on a normal start, and what to do next when it follows a restart. */
export async function resumeAfterRestart(): Promise<RestartOutcome | null> {
  const note = (await chrome.storage.local.get(RESTART_KEY))[RESTART_KEY] as RestartNote | undefined

  if (note === undefined) {
    return null
  }
  await chrome.storage.local.remove(RESTART_KEY)
  if (note.settings) {
    const url = chrome.runtime.getURL(SETTINGS_PATH) + SITE_ADDED_HASH

    // With the popup coming back, Settings opens in the background: an active Settings tab would be the page the popup
    // shows, and Settings is not a page JWT Radar reads. The window is gone when Settings was its only tab: open
    // Settings in a new tab instead.
    const active = note.popup !== true

    await chrome.tabs
      .create({
        url,
        ...note.settings,
        active,
      })
      .catch(() => chrome.tabs.create({ url, active }))
  }

  return { openPopup: note.popup === true }
}

/**
 * Runs at worker start. After a restart it brings the extension back in line (`reconcile`), and then opens the popup
 * the restart closed. openPopup needs Chrome 127, and an older Chrome refuses: the reload mark on the icon is left to
 * say the same. A failure here must not stop anything else, so it is swallowed.
 */
export async function continueAfterRestart(reconcile: () => Promise<void>): Promise<void> {
  const outcome = await resumeAfterRestart()

  if (outcome === null) {
    return
  }
  await reconcile()
  if (outcome.openPopup) {
    await openPopupOrRecord()
  }
}

/**
 * Runs when sites are allowed. The first grant of a worker that started without host access restarts the extension,
 * and the restart brings the popup back (`continueAfterRestart`). Any later grant needs no restart, but Chrome's
 * prompt closed the popup just the same, so the popup is opened again here when it asked for the grant.
 */
export async function afterGrant(added: string[], startedWithHosts: boolean): Promise<void> {
  if (added.length === 0) {
    return
  }
  if (startedWithHosts) {
    await reopenPopupAfterGrant()

    return
  }
  await restartForRequestReader().catch(() => recordDiagnostic('request-reader', 'RESTART_FAILED'))
}
