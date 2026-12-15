import { getPrefs, Prefs, setPrefs } from './prefs'

/** Shown once, after the first copy, and only while auto-clear is off. The popup records that it was shown. */
export function isClipboardHintDue(prefs: Pick<Prefs, 'autoClearClipboard' | 'clipboardHintSeen'>): boolean {
  return !prefs.autoClearClipboard && !prefs.clipboardHintSeen
}

export const CLIPBOARD_HINT_TEXT =
  'Tip: JWT Radar can clear copied tokens from the clipboard after a delay. Turn on Auto-clear clipboard in Settings, Security.'

/**
 * Decides whether the tip is shown now, and records that it was. Returns true only for the one call that shows it.
 * Recorded before the caller shows the tip, so a popup closed at once still counts as having shown it.
 */
export async function takeClipboardTip(): Promise<boolean> {
  if (!isClipboardHintDue(await getPrefs())) {
    return false
  }
  await setPrefs({ clipboardHintSeen: true })

  return true
}
