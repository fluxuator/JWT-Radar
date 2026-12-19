import { recordDiagnostic } from '../lib/diagnostic-errors'
import { takePopupGrant } from '../lib/popup-grant'

/**
 * Opens the popup. Chrome may refuse, for example when no window has focus, or before Chrome 127. A refusal must not
 * stop anything else, so it is counted: a support report then shows that the popup did not open.
 */
export async function openPopupOrRecord(): Promise<void> {
  await chrome.action.openPopup().catch(() => recordDiagnostic('popup', 'OPEN_FAILED'))
}

/**
 * Chrome's permission prompt closes the popup that asked for it. After a site is allowed from the popup, this opens it
 * again, so the user lands on the Waiting view and its "Reload page" button. The mark that the popup set tells a grant
 * made from the popup from one made anywhere else, such as `chrome://extensions`, which must not pop it up.
 */
export async function reopenPopupAfterGrant(): Promise<void> {
  if (await takePopupGrant().catch(() => false)) {
    await openPopupOrRecord()
  }
}
