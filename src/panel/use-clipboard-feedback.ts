import { useEffect, useState } from 'preact/hooks'
import { Temporal } from 'temporal-polyfill'

import {
  CLEANUP_RESULT_KEY,
  CleanupResult,
  CLEARED_CONFIRM_MS,
  CLIPBOARD_TIMEOUT_DEFAULT_MS,
  CopyOrigin,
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

export interface ClipboardFeedback {
  /** The countdown of the copy this view owns, or null. */
  countdown: CleanupCountdown | null
  /** True for CLEARED_CONFIRM_MS after the clipboard was cleared for the copy this view owns. */
  cleared: boolean
}

/**
 * Which copy a view may show feedback for. Detected tokens show the copies made from the detected list. Manual decoder
 * shows only the copy its own explicit Copy token made in the current workflow, and no copy is owned until that happens.
 */
export type FeedbackOwner = { mode: 'detected' } | { mode: 'manual'; copyId: string | null }

/**
 * The clipboard feedback for one view. The background owns the cleanup timer and the result; this hook only reads them.
 * The global cleanup operation is never changed here: hiding a countdown is a presentation decision.
 */
export function useClipboardFeedback(token: string, owner: FeedbackOwner): ClipboardFeedback {
  const detected = owner.mode === 'detected'
  const manualCopyId = owner.mode === 'manual' ? owner.copyId : null
  const [hashed, setHashed] = useState<{ token: string; fingerprint: string } | undefined>(undefined)
  const [pending, setPending] = useState<TimedCleanup | undefined>(undefined)
  const [result, setResult] = useState<CleanupResult | undefined>(undefined)
  const [totalMs, setTotalMs] = useState<number>(CLIPBOARD_TIMEOUT_DEFAULT_MS)
  const [now, setNow] = useState(() => Temporal.Now.instant().epochMilliseconds)

  // Detected feedback matches the token's fingerprint. Manual feedback matches the copy identity only, so an identical
  // token that was pasted or decoded in Manual decoder never inherits a countdown from another view.
  useEffect(() => {
    if (!detected) {
      return
    }

    let current = true

    void fingerprintOf(token).then((value) => {
      if (current) {
        setHashed({ token, fingerprint: value })
      }
    })

    return () => {
      current = false
    }
  }, [token, detected])

  useEffect(() => {
    const load = async (): Promise<void> => {
      const [stored, prefs] = await Promise.all([
        chrome.storage.session.get([PENDING_KEY, CLEANUP_RESULT_KEY]),
        getPrefs(),
      ])
      const record = stored[PENDING_KEY] as PendingCleanup | undefined

      setPending(isTimed(record) ? record : undefined)
      setResult(stored[CLEANUP_RESULT_KEY] as CleanupResult | undefined)
      setTotalMs(prefs.clipboardTimeoutMs)
      setNow(Temporal.Now.instant().epochMilliseconds)
    }
    const listener = (changes: Record<string, unknown>, area: string): void => {
      if (area === 'session' && (PENDING_KEY in changes || CLEANUP_RESULT_KEY in changes)) {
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

  // Hides the confirmation when its time is up, without waiting for another storage change.
  const clearedAt = result?.clearedAt

  useEffect(() => {
    if (clearedAt === undefined) {
      return
    }

    const wait = clearedAt + CLEARED_CONFIRM_MS - Temporal.Now.instant().epochMilliseconds
    const timer = setTimeout(() => setNow(Temporal.Now.instant().epochMilliseconds), Math.max(0, wait) + 1)

    return () => clearTimeout(timer)
  }, [clearedAt])

  const fingerprint = hashed?.token === token ? hashed.fingerprint : undefined
  // eslint-disable-next-line fluxuator/expand-objects -- Prettier collapses it again; fixed after eslint-config-fluxuator 5.2.0
  const owns = (record: { fingerprint: string; origin?: CopyOrigin; copyId?: string }): boolean =>
    detected
      ? record.origin !== 'manual' && fingerprint !== undefined && record.fingerprint === fingerprint
      : manualCopyId !== null && record.copyId === manualCopyId

  const countdown =
    pending && owns(pending) && pending.deadlineMs > now ? { remainingMs: pending.deadlineMs - now, totalMs } : null
  const cleared = result !== undefined && owns(result) && now - result.clearedAt < CLEARED_CONFIRM_MS

  return { countdown, cleared }
}
