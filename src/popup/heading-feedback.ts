import { CLEARED_CONFIRM_MS } from '../lib/clipboard-cleanup'

import { ClipboardFeedback } from './footnotes'
import { PopupView, TokenRowModel } from './view'

/** The result of the latest copy from the popup. */
export interface Notice {
  ok: boolean
  id: number
}

/** The one message at the right end of the heading row, and the token that the clipboard cleanup confirmation marks. */
export function headingFeedback(
  notice: Notice | null,
  result: PopupView['cleanupResult'],
  now: number,
  rows: TokenRowModel[]
) {
  // The confirmation belongs to the token whose clipboard copy was really cleared, and only for a short while. A copy
  // made in the Manual decoder never marks a detected token.
  const clearedFingerprint =
    result !== undefined && result.origin !== 'manual' && now - result.clearedAt < CLEARED_CONFIRM_MS
      ? result.fingerprint
      : undefined
  // The latest of the copy result and the clipboard cleanup result wins.
  const copyFeedback: ClipboardFeedback | null =
    notice === null ? null : { kind: notice.ok ? 'copied' : 'failed', id: notice.id }
  const clearedFeedback: ClipboardFeedback | null =
    clearedFingerprint !== undefined &&
    result !== undefined &&
    rows.some((row) => row.fingerprint === clearedFingerprint)
      ? { kind: 'cleared', id: result.clearedAt }
      : null
  const feedback =
    (clearedFeedback?.id ?? 0) > (copyFeedback?.id ?? 0) ? clearedFeedback : (copyFeedback ?? clearedFeedback)

  return {
    feedback,
    clearedFingerprint,
  }
}
