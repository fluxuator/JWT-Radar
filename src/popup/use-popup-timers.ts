import { useEffect } from 'preact/hooks'
import { Temporal } from 'temporal-polyfill'

import { CLEARED_CONFIRM_MS } from '../lib/clipboard-cleanup'

import { nextExpiryDelayMs } from './expired'
import { PopupView } from './view'

const COUNTDOWN_TICK_MS = 1000

/** Keeps the popup's clock in step with its view: token expiry, the cleanup countdown and the cleared confirmation. */
export function usePopupTimers(
  view: PopupView | null,
  now: number,
  setNow: (nowMs: number) => void,
  refresh: () => Promise<void>
): void {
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
  }, [view, now, setNow])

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
  }, [deadline, refresh, setNow])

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
  }, [clearedAt, setNow])
}
