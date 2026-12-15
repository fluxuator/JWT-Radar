import { Prefs } from './prefs'

/** Shown once, after the first copy, and only while auto-clear is off. The popup records that it was shown. */
export function isClipboardHintDue(prefs: Pick<Prefs, 'autoClearClipboard' | 'clipboardHintSeen'>): boolean {
  return !prefs.autoClearClipboard && !prefs.clipboardHintSeen
}

export const CLIPBOARD_HINT_TEXT =
  'Tip: JWT Radar can clear copied tokens from the clipboard after a delay. Turn on Auto-clear clipboard in Settings, Security.'
