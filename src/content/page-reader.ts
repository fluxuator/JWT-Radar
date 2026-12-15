// Reads JWT candidates from page storage and cookies, for the content script. It sends candidate strings only; the
// background validates them and decides what to keep.

import { MAX_CANDIDATES_PER_SCAN, prefilterCandidates } from '../lib/candidates'
import { ReaderStatus } from '../lib/messages'

const SCAN_INTERVAL_MS = 3000
/** A value still on the page is sent again after this long, so retention, measured from lastSeen, keeps it listed. */
const RESEND_MS = 30_000
const SENT_LIMIT = 500

/**
 * Starts reading the page: asks the background for permission, then scans on a timer while the page is visible.
 * Returns a function that stops it. The content script never stops, specs do.
 */
export function startPageReader(): () => void {
  /** Value to the time it was last sent (performance.now, monotonic). */
  const sent = new Map<string, number>()
  /** Cached answer from the background. The background checks every candidate again, so a stale true leaks nothing. */
  let reading = false

  /** A stored value with the key it was found under. The key is sent as a name only, never used for anything else. */
  type Pair = { name: string; value: string }

  const storagePairs = (name: 'localStorage' | 'sessionStorage'): Pair[] => {
    try {
      const store = window[name]
      const pairs: Pair[] = []

      for (let index = 0; index < store.length; index += 1) {
        const key = store.key(index)
        const value = key === null ? null : store.getItem(key)

        if (key !== null && typeof value === 'string') {
          pairs.push({ name: key, value })
        }
      }

      return pairs
    } catch {
      return []
    }
  }

  const cookiePairs = (): Pair[] =>
    document.cookie.split(';').map((part) => {
      const index = part.indexOf('=')
      const name = (index >= 0 ? part.slice(0, index) : part).trim()
      const raw = index >= 0 ? part.slice(index + 1).trim() : ''

      try {
        return { name, value: decodeURIComponent(raw) }
      } catch {
        return { name, value: raw }
      }
    })

  const sendNew = (source: 'local-storage' | 'session-storage' | 'cookie', pairs: Pair[]): void => {
    const nowMs = performance.now()
    const candidates = pairs
      .filter((pair) => prefilterCandidates([pair.value]).length === 1)
      .slice(0, MAX_CANDIDATES_PER_SCAN)
    const due = candidates.filter((pair) => {
      const last = sent.get(pair.value)

      return last === undefined || nowMs - last >= RESEND_MS
    })

    if (due.length === 0) {
      return
    }
    if (sent.size > SENT_LIMIT) {
      sent.clear()
    }
    due.forEach((pair) => sent.set(pair.value, nowMs))
    void chrome.runtime
      .sendMessage({
        type: 'candidates',
        source,
        values: due.map((pair) => pair.value),
        names: due.map((pair) => pair.name),
      })
      .catch(() => undefined)
  }

  /** Asks the background whether this page may be read. No answer means no reading. */
  const mayRead = async (): Promise<boolean> => {
    try {
      const status = await chrome.runtime.sendMessage<{ type: 'reader-status' }, ReaderStatus | undefined>({
        type: 'reader-status',
      })

      return status?.reading === true
    } catch {
      return false
    }
  }

  // Reading page storage is local and cheap. Messages go out only for new or due values, so an idle page lets the
  // service worker sleep instead of waking it every few seconds.
  const scan = (): void => {
    if (!reading || document.visibilityState !== 'visible') {
      return
    }
    sendNew('local-storage', storagePairs('localStorage'))
    sendNew('session-storage', storagePairs('sessionStorage'))
    sendNew('cookie', cookiePairs())
  }

  /** Asks again when the page becomes visible or monitoring is paused or resumed. */
  const refreshStatus = (): void => {
    void mayRead().then((allowed) => {
      reading = allowed
      scan()
    })
  }

  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') {
      refreshStatus()
    }
  }
  const onStorage = (changes: Record<string, chrome.storage.StorageChange>, area: string): void => {
    if (area === 'local' && 'pausedOrigins' in changes) {
      refreshStatus()
    }
  }

  refreshStatus()

  const timer = setInterval(scan, SCAN_INTERVAL_MS)

  document.addEventListener('visibilitychange', onVisibility)
  chrome.storage.onChanged.addListener(onStorage)

  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    chrome.storage.onChanged.removeListener(onStorage)
  }
}
