import { useEffect, useState } from 'react'
import { Temporal } from 'temporal-polyfill'

import {
  CLIPBOARD_TIMEOUT_DEFAULT_MS,
  fingerprintOf,
  isTimed,
  PENDING_KEY,
  PendingCleanup,
  TimedCleanup,
} from '../lib/clipboard-cleanup'
import { getPrefs } from '../lib/prefs'

const TICK_MS = 1000

export interface CleanupCountdown {
  remainingMs: number
  totalMs: number
}

/**
 * The clipboard cleanup countdown for one token, or null when that token is not the one waiting to be cleared. The
 * background owns the timer. This only reads the pending record, so the panel never holds a copy of the token.
 */
export function useCleanupCountdown(token: string): CleanupCountdown | null {
  const [fingerprint, setFingerprint] = useState<string | undefined>(undefined)
  const [pending, setPending] = useState<TimedCleanup | undefined>(undefined)
  const [totalMs, setTotalMs] = useState<number>(CLIPBOARD_TIMEOUT_DEFAULT_MS)
  const [now, setNow] = useState(() => Temporal.Now.instant().epochMilliseconds)

  useEffect(() => {
    let current = true

    void fingerprintOf(token).then((value) => {
      if (current) {
        setFingerprint(value)
      }
    })

    return () => {
      current = false
    }
  }, [token])

  useEffect(() => {
    const load = async (): Promise<void> => {
      const [stored, prefs] = await Promise.all([chrome.storage.session.get(PENDING_KEY), getPrefs()])
      const record = stored[PENDING_KEY] as PendingCleanup | undefined

      setPending(isTimed(record) ? record : undefined)
      setTotalMs(prefs.clipboardTimeoutMs)
      setNow(Temporal.Now.instant().epochMilliseconds)
    }
    const listener = (changes: Record<string, unknown>, area: string): void => {
      if (area === 'session' && PENDING_KEY in changes) {
        void load()
      }
    }

    void load()
    chrome.storage.onChanged.addListener(listener)

    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  const deadline = pending?.deadlineMs

  useEffect(() => {
    if (deadline === undefined) {
      return
    }

    const timer = setInterval(() => setNow(Temporal.Now.instant().epochMilliseconds), TICK_MS)

    return () => clearInterval(timer)
  }, [deadline])

  if (!pending || pending.fingerprint !== fingerprint || pending.deadlineMs <= now) {
    return null
  }

  return { remainingMs: pending.deadlineMs - now, totalMs }
}
