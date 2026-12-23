// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/preact'

import { CLEANUP_RESULT_KEY, CleanupResult, fingerprintOf, PENDING_KEY, PendingCleanup } from '../lib/clipboard-cleanup'

import { FeedbackOwner, useClipboardFeedback } from './use-clipboard-feedback'

const COPIED = 'aaa.bbb.ccc'
const OTHER = 'ddd.eee.fff'
const COPY_ID = 'copy-1'

function Probe({ token, owner }: { token: string; owner: FeedbackOwner }) {
  const { countdown, cleared } = useClipboardFeedback(token, owner)

  return <p>{`${countdown ? 'counting' : 'idle'} ${cleared ? 'cleared' : 'quiet'}`}</p>
}

const flush = () =>
  act(async () => {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
  })

/** Installs extension storage holding the given records. Storage keys not listed are empty. */
function storeRecords(records: { pending?: PendingCleanup; result?: CleanupResult }): void {
  const stored: Record<string, unknown> = {}

  if (records.pending) {
    stored[PENDING_KEY] = records.pending
  }
  if (records.result) {
    stored[CLEANUP_RESULT_KEY] = records.result
  }
  globalThis.chrome = {
    storage: {
      session: {
        get: () => Promise.resolve(stored),
      },
      local: {
        get: () => Promise.resolve({}),
      },
      onChanged: {
        addListener: () => undefined,
        removeListener: () => undefined,
      },
    },
  } as unknown as typeof chrome
}

const pendingFor = async (token: string, origin: 'detected' | 'manual', copyId: string): Promise<PendingCleanup> => ({
  fingerprint: await fingerprintOf(token),
  deadlineMs: Date.now() + 60_000,
  tabId: 1,
  origin,
  copyId,
})

describe(useClipboardFeedback, () => {
  it('shows a detected token its own countdown, and never another token it has not copied', async () => {
    storeRecords({ pending: await pendingFor(COPIED, 'detected', COPY_ID) })

    const { rerender } = render(<Probe token={COPIED} owner={{ mode: 'detected' }} />)

    expect(await screen.findByText('counting quiet')).toBeTruthy()

    rerender(<Probe token={OTHER} owner={{ mode: 'detected' }} />)
    expect(screen.getByText('idle quiet')).toBeTruthy()
  })

  it('shows nothing in Manual decoder for the same token copied from the detected list', async () => {
    storeRecords({ pending: await pendingFor(COPIED, 'detected', COPY_ID) })

    render(<Probe token={COPIED} owner={{ mode: 'manual', copyId: null }} />)
    await flush()

    expect(screen.getByText('idle quiet')).toBeTruthy()
  })

  it('shows nothing in detected mode for a copy that was made in Manual decoder', async () => {
    storeRecords({ pending: await pendingFor(COPIED, 'manual', COPY_ID) })

    render(<Probe token={COPIED} owner={{ mode: 'detected' }} />)
    await flush()

    expect(screen.getByText('idle quiet')).toBeTruthy()
  })

  it('shows the countdown in Manual decoder only for the copy that workflow made', async () => {
    storeRecords({ pending: await pendingFor(COPIED, 'manual', COPY_ID) })

    const { rerender } = render(<Probe token={COPIED} owner={{ mode: 'manual', copyId: COPY_ID }} />)

    await flush()
    expect(screen.getByText('counting quiet')).toBeTruthy()

    rerender(<Probe token={COPIED} owner={{ mode: 'manual', copyId: 'copy-2' }} />)
    expect(screen.getByText('idle quiet')).toBeTruthy()
  })

  it('shows Clipboard cleared for the owning copy, then stops after the confirmation time', async () => {
    storeRecords({
      result: {
        fingerprint: await fingerprintOf(COPIED),
        origin: 'manual',
        copyId: COPY_ID,
        clearedAt: Date.now(),
      },
    })

    render(<Probe token={COPIED} owner={{ mode: 'manual', copyId: COPY_ID }} />)
    await flush()
    expect(screen.getByText('idle cleared')).toBeTruthy()

    // Real timers: the hide happens on the real clock, so the test does not depend on how fake clocks treat Temporal.
    expect(await screen.findByText('idle quiet', {}, { timeout: 3500 })).toBeTruthy()
  })

  it('does not show a cleared confirmation of an obsolete copy to a newer copy', async () => {
    storeRecords({
      result: {
        fingerprint: await fingerprintOf(COPIED),
        origin: 'manual',
        copyId: 'old',
        clearedAt: Date.now(),
      },
    })

    render(<Probe token={COPIED} owner={{ mode: 'manual', copyId: COPY_ID }} />)
    await flush()

    expect(screen.getByText('idle quiet')).toBeTruthy()
  })
})
