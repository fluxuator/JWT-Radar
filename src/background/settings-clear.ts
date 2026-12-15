/**
 * Clear copied token, asked by the Settings page. Only extension pages may ask: a content script always has a tab,
 * and a page must not be able to clear the clipboard through the extension.
 */
export async function clearCopiedFromSettings(
  sender: chrome.runtime.MessageSender,
  runCleanup: () => Promise<void>
): Promise<{ ok: boolean }> {
  if (sender.tab !== undefined) {
    return { ok: false }
  }

  await runCleanup()

  return { ok: true }
}
