import { Temporal } from 'temporal-polyfill'

import {
  CLEANUP_RESULT_KEY,
  CleanupOutcome,
  CleanupResult,
  CLEARED_CLIPBOARD_VALUE,
  CLIPBOARD_PERMISSIONS,
  CopyOrigin,
  decideCleanup,
  fingerprintOf,
  PENDING_KEY,
  PendingCleanup,
} from '../lib/clipboard-cleanup'
import { recordDiagnostic } from '../lib/diagnostic-errors'
import { getPrefs } from '../lib/prefs'

/**
 * Clipboard cleanup. Best effort: the alarm wakes the service worker, the offscreen document reads and writes the
 * clipboard, and nothing about the clipboard content is stored or logged. Only the fingerprint and the deadline are kept.
 *
 * Verified in Chrome 159: an offscreen document with clipboardRead and clipboardWrite can read the clipboard through
 * execCommand('paste'), and write through execCommand('copy'). Clearing to an empty string is not possible from there,
 * so the token is replaced with a single space.
 */

export const CLEANUP_ALARM = 'jwt-radar-clipboard-cleanup'

const OFFSCREEN_URL = 'offscreen.html'

const now = (): number => Temporal.Now.instant().epochMilliseconds

async function clipboardReadGranted(): Promise<boolean> {
  return chrome.permissions.contains(CLIPBOARD_PERMISSIONS)
}

async function pendingCleanup(): Promise<PendingCleanup | undefined> {
  const stored = await chrome.storage.session.get(PENDING_KEY)

  return stored[PENDING_KEY] as PendingCleanup | undefined
}

/**
 * Called after a copy has succeeded. Replaces any earlier tracked copy. Without the clipboard permissions nothing is
 * tracked, because nothing could be checked later. With them the copy is tracked for the Clear copied token command,
 * and the timer runs only when auto-clear is on.
 */
export async function scheduleCleanup(
  token: string,
  tabId: number,
  copy: { origin?: CopyOrigin; copyId?: string } = {}
): Promise<void> {
  const prefs = await getPrefs()

  if (!(await clipboardReadGranted())) {
    return
  }

  const deadlineMs = prefs.autoClearClipboard ? now() + prefs.clipboardTimeoutMs : null
  const pending: PendingCleanup = {
    fingerprint: await fingerprintOf(token),
    deadlineMs,
    tabId,
    origin: copy.origin ?? 'detected',
    copyId: copy.copyId ?? crypto.randomUUID(),
  }

  await chrome.storage.session.set({ [PENDING_KEY]: pending })
  if (deadlineMs === null) {
    await chrome.alarms.clear(CLEANUP_ALARM)
  } else {
    await chrome.alarms.create(CLEANUP_ALARM, { when: deadlineMs })
  }
}

/** Auto-clear was switched off: stop the timer, keep the tracked copy for the manual command. */
export async function disarmCleanup(): Promise<void> {
  const pending = await pendingCleanup()

  await chrome.alarms.clear(CLEANUP_ALARM)
  if (pending) {
    await chrome.storage.session.set({
      [PENDING_KEY]: {
        ...pending,
        deadlineMs: null,
      },
    })
  }
}

/** Stops tracking without touching the clipboard. */
async function cancelCleanup(): Promise<void> {
  await chrome.storage.session.remove(PENDING_KEY)
  await chrome.alarms.clear(CLEANUP_ALARM)
}

async function ensureOffscreen(): Promise<void> {
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({
      url: OFFSCREEN_URL,
      reasons: [chrome.offscreen.Reason.CLIPBOARD],
      justification: 'Read the clipboard once to check it still holds a copied token, then replace it.',
    })
  }
}

async function offscreenRead(): Promise<string> {
  await ensureOffscreen()

  const reply = await chrome.runtime.sendMessage<{ op: 'read' }, { ok: boolean; value: string } | undefined>({
    op: 'read',
  })

  if (!reply?.ok) {
    throw new Error('clipboard read failed')
  }

  return reply.value
}

/** The offscreen document exists only for one cleanup. Closing it keeps it short-lived, as the justification says. */
async function closeOffscreen(): Promise<void> {
  if (await chrome.offscreen.hasDocument()) {
    await chrome.offscreen.closeDocument()
  }
}

async function offscreenWrite(text: string): Promise<boolean> {
  await ensureOffscreen()

  const reply = await chrome.runtime.sendMessage<{ op: 'write'; text: string }, { ok: boolean } | undefined>({
    op: 'write',
    text,
  })

  return reply?.ok === true
}

/**
 * Alarm handler and the Clear copied token command. Reads the clipboard once and clears it only when it still holds
 * the tracked copy. With no tracked copy, nothing is read. Reports what it did, so Settings can say so.
 */
export async function runCleanup(): Promise<CleanupOutcome> {
  const pending = await pendingCleanup()

  if (!pending) {
    return 'none'
  }

  let clipboardFingerprint: string | null = null

  if (await clipboardReadGranted()) {
    const value = await offscreenRead().catch(() => {
      recordDiagnostic('clipboard', 'CLIPBOARD_READ_FAILED')

      return ''
    })

    clipboardFingerprint = value === '' ? null : await fingerprintOf(value)
  }

  const decision = decideCleanup({
    pending,
    clipboardFingerprint,
    permissionGranted: await clipboardReadGranted(),
  })

  let outcome: CleanupOutcome = 'unchanged'

  try {
    if (decision === 'clear' && (await offscreenWrite(CLEARED_CLIPBOARD_VALUE))) {
      outcome = 'cleared'

      // Only a write that succeeded is reported. The result holds no token, only its fingerprint and copy identity.
      const result: CleanupResult = {
        fingerprint: pending.fingerprint,
        origin: pending.origin ?? 'detected',
        copyId: pending.copyId,
        clearedAt: now(),
      }

      await chrome.storage.session.set({ [CLEANUP_RESULT_KEY]: result })
    }

    return outcome
  } finally {
    // Every outcome ends the pending cleanup. Clipboard content that differs from the copy is not replaced.
    await cancelCleanup()
    await closeOffscreen().catch(() => undefined)
  }
}
