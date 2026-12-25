import { useState } from 'preact/hooks'

import { isExpiredAt } from './expired'
import { holdPopupHeight, releasePopupHeight } from './list-layout'
import { PopupView } from './view'

/** The rows that the popup lists, and the control that shows or hides the expired ones. */
export function useExpiredRows(view: PopupView | null, now: number) {
  // Temporary: a popup opened again starts with expired tokens hidden, so this state is never saved.
  const [showExpired, setShowExpired] = useState(false)

  // Hidden rows are a view decision only: the stored tokens, retention and the clipboard are not touched.
  const allRows = view?.rows ?? []
  const expiredCount = allRows.filter((row) => isExpiredAt(row.item.token, now)).length
  const hideExpired = view?.hideExpiredTokens === true && !showExpired
  const visibleRows = hideExpired ? allRows.filter((row) => !isExpiredAt(row.item.token, now)) : allRows

  // The popup keeps its height while the layout changes, so the freed space goes to the list. Showing expired tokens
  // takes the compact layout. Hiding them gives it back, and the popup is free to resize once that has ended.
  const toggleExpired = () => {
    holdPopupHeight()
    if (showExpired) {
      releasePopupHeight()
    }
    setShowExpired((shown) => !shown)
  }
  const expiredToggle =
    view?.hideExpiredTokens && expiredCount > 0
      ? {
          count: expiredCount,
          expanded: showExpired,
          onToggle: toggleExpired,
        }
      : undefined

  return {
    allRows,
    visibleRows,
    expiredToggle,
  }
}
