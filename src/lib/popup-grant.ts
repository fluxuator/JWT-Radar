import { Temporal } from 'temporal-polyfill'

/**
 * The popup marks a site grant it asks for. The extension restarts after the first grant, and only a grant made from
 * the popup brings the popup back: a site allowed from `chrome://extensions` must not pop it up. The popup is closed
 * by Chrome's prompt before it learns the answer, so the mark cannot be cleared on a refusal. It expires instead.
 */
export const POPUP_GRANT_KEY = 'popupGrantAskedAt'
export const POPUP_GRANT_TTL_MS = 2 * 60 * 1000

export async function markPopupGrant(): Promise<void> {
  await chrome.storage.session.set({ [POPUP_GRANT_KEY]: Temporal.Now.instant().epochMilliseconds })
}

/** True when the popup asked for a grant in the last two minutes. The mark is removed either way. */
export async function takePopupGrant(): Promise<boolean> {
  const askedAt = (await chrome.storage.session.get(POPUP_GRANT_KEY))[POPUP_GRANT_KEY]

  await chrome.storage.session.remove(POPUP_GRANT_KEY)

  return typeof askedAt === 'number' && Temporal.Now.instant().epochMilliseconds - askedAt < POPUP_GRANT_TTL_MS
}
