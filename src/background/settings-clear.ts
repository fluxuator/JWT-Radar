import { CleanupOutcome } from '../lib/clipboard-cleanup'
import { ClearCopiedResponse } from '../lib/messages'

/**
 * Clear copied token, asked by the Settings page. Only that page may ask: a content script sends from the web page's
 * URL, and a page must not be able to clear the clipboard through the extension. Settings opens in a tab
 * (`open_in_tab`), so the check is the sender URL, not the absence of a tab.
 */
export async function clearCopiedFromSettings(
  sender: chrome.runtime.MessageSender,
  runCleanup: () => Promise<CleanupOutcome>,
  settingsUrl: string = chrome.runtime.getURL('options/options.html')
): Promise<ClearCopiedResponse> {
  const fromSettings = sender.id === chrome.runtime.id && sender.url?.split(/[?#]/)[0] === settingsUrl

  if (!fromSettings) {
    return { ok: false }
  }

  return { ok: true, outcome: await runCleanup() }
}
