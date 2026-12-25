import { copyText } from '@fluxuator/plugwright/ui'
import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import { Temporal } from 'temporal-polyfill'

import { CLEANUP_RESULT_KEY, CLEARED_CONFIRM_MS, COPY_SUCCESS_MS, PENDING_KEY } from '../lib/clipboard-cleanup'
import { takeClipboardTip } from '../lib/clipboard-hint'
import { originPattern } from '../lib/origin'
import { markPopupGrant } from '../lib/popup-grant'
import { getPrefs, setPrefs } from '../lib/prefs'
import { relatedHashFor } from '../lib/related-link'
import { SECURITY_HASH } from '../lib/security-link'
import { touchesTabState } from '../lib/tab-keys'
import { Footer } from '../ui/footer'

import { Flash } from './cards'
import { isExpiredAt, nextExpiryDelayMs } from './expired'
import { ClipboardFeedback } from './footnotes'
import { Header } from './header'
import { holdPopupHeight, isCompactLayout, releasePopupHeight } from './list-layout'
import { SiteStatusBar } from './site-status'
import { ClipboardTip, DisabledView, IdleView, UnsupportedView, WaitingView } from './states'
import { TokenList } from './token-list'
import { useCloseOnReload } from './use-close-on-reload'
import { loadPopupView, PopupView, TokenRowModel } from './view'

const COUNTDOWN_TICK_MS = 1000
// How long the "Copied to clipboard" line stays. The card checkmark keeps its own COPY_SUCCESS_MS.
const CONFIRMATION_MS = 2000

interface Notice {
  ok: boolean
  id: number
}

/**
 * The popup. The view is reloaded from the active tab, the background and storage. Reloads overlap (a copy and
 * a storage event arrive together), so a load that finishes after a newer one has started is dropped.
 */
export function App({ version }: { version: string }) {
  const [view, setView] = useState<PopupView | null>(null)
  const [flashes, setFlashes] = useState<Record<string, Flash>>({})
  const [notice, setNotice] = useState<Notice | null>(null)
  const [clipboardTip, setClipboardTip] = useState(false)
  const [now, setNow] = useState(() => Temporal.Now.instant().epochMilliseconds)
  const loadSeqRef = useRef(0)
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const refresh = useCallback(async () => {
    const seq = ++loadSeqRef.current
    const next = await loadPopupView()

    if (seq === loadSeqRef.current) {
      setView(next)
      setNow(next.nowMs)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Temporary: a popup opened again starts with expired tokens hidden, so this state is never saved.
  const [showExpired, setShowExpired] = useState(false)

  // Expiry changes with the clock, so the popup sleeps until the next exp claim and re-reads visibility then.
  useEffect(() => {
    if (!view) {
      return
    }

    const delay = nextExpiryDelayMs(
      view.rows.map((row) => row.expiresAtMs),
      now
    )

    if (delay === undefined) {
      return
    }

    const timer = setTimeout(() => setNow(Temporal.Now.instant().epochMilliseconds), delay)

    return () => clearTimeout(timer)
  }, [view, now])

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

  // The background writes the pending cleanup, its result and the tab's tokens. Reload when any changes, so an open popup
  // stops saying "Waiting" as soon as a token arrives, and shows the cleared confirmation when it is real.
  useEffect(() => {
    const listener = (changes: Record<string, unknown>, area: string) => {
      if (area === 'session' && (PENDING_KEY in changes || CLEANUP_RESULT_KEY in changes || touchesTabState(changes))) {
        void refresh()
      }
    }

    // Kept for the cleanup, which can run after a test has removed the chrome global.
    const storageChanges = chrome.storage.onChanged

    storageChanges.addListener(listener)

    return () => storageChanges.removeListener(listener)
  }, [refresh])

  // Ticks once a second while a cleanup is pending. At the deadline the view reloads, which removes the ring.
  const deadline = view?.pending?.deadlineMs

  useEffect(() => {
    if (deadline === undefined) {
      return
    }

    const timer = setInterval(() => {
      const nowMs = Temporal.Now.instant().epochMilliseconds

      if (nowMs >= deadline) {
        clearInterval(timer)
        void refresh()
      } else {
        setNow(nowMs)
      }
    }, COUNTDOWN_TICK_MS)

    return () => clearInterval(timer)
  }, [deadline, refresh])

  useEffect(() => () => clearTimeout(noticeTimerRef.current), [])

  // The "Clipboard cleared" confirmation lasts CLEARED_CONFIRM_MS. Sleep until then, so it ends without another event.
  const clearedAt = view?.cleanupResult?.clearedAt

  useEffect(() => {
    if (clearedAt === undefined) {
      return
    }

    const wait = clearedAt + CLEARED_CONFIRM_MS - Temporal.Now.instant().epochMilliseconds

    if (wait < 0) {
      return
    }

    const timer = setTimeout(() => setNow(Temporal.Now.instant().epochMilliseconds), wait + 1)

    return () => clearTimeout(timer)
  }, [clearedAt])

  // Only the Waiting view asks for a reload, so only it closes when the page reloads. A token list stays open.
  useCloseOnReload(view?.tabId, view?.mode === 'waiting')

  if (view === null) {
    return null
  }

  const origin = view.origin
  // A paused site shows the same layout as a monitored one. Only the radar, its action and the status label change.
  const paused = view.status === 'paused'

  /** Pauses or resumes capture for the site. The permission stays granted; only capture stops. */
  const setPaused = async (paused: boolean): Promise<void> => {
    if (origin === null) {
      return
    }

    const prefs = await getPrefs()
    const pausedOrigins = paused
      ? [...new Set([...prefs.pausedOrigins, origin])]
      : prefs.pausedOrigins.filter((item) => item !== origin)

    await setPrefs({ pausedOrigins })
    await refresh()
  }

  const enable = (): void => {
    if (origin === null) {
      return
    }

    // The permission request is the first call in the click handler, so Chrome treats it as user-initiated.
    const request = chrome.permissions.request({ origins: [originPattern(origin)] })

    // Chrome's prompt closes this popup, and the restart after the first site brings it back only for this request.
    void markPopupGrant()
    void request.then((granted) => (granted ? refresh() : undefined))
  }

  /** Removes one token from this tab's list, in JWT Radar's cache only. The popup reloads on the background's write. */
  const removeRow = async (row: TokenRowModel): Promise<void> => {
    if (view.tabId !== undefined) {
      await chrome.runtime.sendMessage({
        type: 'remove-token',
        tabId: view.tabId,
        token: row.item.token,
      })
    }
    await refresh()
  }

  /** Opens Settings on this site's Related hosts panel, in a new tab. */
  const openRelatedHosts = (): void => {
    if (origin === null) {
      return
    }

    void chrome.tabs.create({ url: chrome.runtime.getURL(`options.html${relatedHashFor(origin)}`) })
  }

  /** Opens Settings on the Auto-clear clipboard switch, in a new tab. */
  const openSecurity = (): void => {
    void chrome.tabs.create({ url: chrome.runtime.getURL(`options.html${SECURITY_HASH}`) })
  }

  // The confirmation belongs to the token whose clipboard copy was really cleared, and only for a short while. A copy
  // made in the Manual decoder never marks a detected token.
  const result = view.cleanupResult
  const clearedFingerprint =
    result !== undefined && result.origin !== 'manual' && now - result.clearedAt < CLEARED_CONFIRM_MS
      ? result.fingerprint
      : undefined
  // One message at the right end of the heading row: the latest of the copy result and the clipboard cleanup result.
  const copyFeedback: ClipboardFeedback | null =
    notice === null ? null : { kind: notice.ok ? 'copied' : 'failed', id: notice.id }
  const clearedFeedback: ClipboardFeedback | null =
    clearedFingerprint !== undefined &&
    result !== undefined &&
    allRows.some((row) => row.fingerprint === clearedFingerprint)
      ? { kind: 'cleared', id: result.clearedAt }
      : null
  const feedback =
    (clearedFeedback?.id ?? 0) > (copyFeedback?.id ?? 0) ? clearedFeedback : (copyFeedback ?? clearedFeedback)
  const siteBar = view.hostname !== null ? <SiteStatusBar hostname={view.hostname} status={view.status} /> : undefined

  const copy = async (row: TokenRowModel): Promise<void> => {
    const ok = await copyText(row.item.token)

    setFlashes((current) => ({ ...current, [row.fingerprint]: ok ? 'copied' : 'failed' }))
    setNotice({ ok, id: Date.now() })
    clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = setTimeout(() => setNotice(null), CONFIRMATION_MS)

    if (ok && view.tabId !== undefined) {
      // The background owns the cleanup timer, so it keeps running after the popup closes.
      void chrome.runtime.sendMessage({
        type: 'copied-token',
        token: row.item.token,
        tabId: view.tabId,
      })
    }
    if (ok && (await takeClipboardTip())) {
      setClipboardTip(true)
    }
    await refresh()
    setTimeout(() => {
      setFlashes((current) => {
        const next = { ...current }

        delete next[row.fingerprint]

        return next
      })
    }, COPY_SUCCESS_MS)
  }

  return (
    <>
      <Header onOpenSettings={() => void chrome.runtime.openOptionsPage()} />
      {view.mode === 'unsupported' && <UnsupportedView />}
      {view.mode === 'permission' && (
        <DisabledView
          onEnable={enable}
          onManageWebsites={() => void chrome.runtime.openOptionsPage()}
          siteBar={siteBar}
        />
      )}
      {view.mode === 'waiting' && (
        <WaitingView
          onReload={() => {
            if (view.tabId !== undefined) {
              void chrome.tabs.reload(view.tabId)
            }
          }}
          onManageRelatedHosts={openRelatedHosts}
          siteBar={siteBar}
        />
      )}
      {view.mode === 'idle' && (
        <IdleView
          cleared={view.cleared}
          paused={paused}
          onTogglePause={() => void setPaused(!paused)}
          onManageRelatedHosts={openRelatedHosts}
        />
      )}
      {view.mode === 'tokens' && (
        <TokenList
          rows={visibleRows}
          radarRows={allRows}
          flashes={flashes}
          pending={view.pending}
          nowMs={now}
          clipboardTimeoutMs={view.clipboardTimeoutMs}
          feedback={feedback}
          clearedFingerprint={clearedFingerprint}
          onCopy={(row) => void copy(row)}
          onRemove={(row) => void removeRow(row)}
          expiredToggle={expiredToggle}
          compact={isCompactLayout(visibleRows.length, showExpired && expiredToggle !== undefined)}
          paused={paused}
          onTogglePause={() => void setPaused(!paused)}
        />
      )}
      {view.mode === 'tokens' && clipboardTip && <ClipboardTip onOpenSecurity={openSecurity} />}
      {/* Onboarding states place the website row after their own action area. Every state ends with it, above the footer. */}
      {view.mode !== 'permission' && view.mode !== 'waiting' && siteBar}
      <Footer version={version} />
    </>
  )
}
