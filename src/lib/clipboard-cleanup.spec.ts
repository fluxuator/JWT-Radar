import {
  cleanupLabel,
  countdownTone,
  decideCleanup,
  fingerprintOf,
  formatCountdown,
  PendingCleanup,
} from './clipboard-cleanup'

const pending: PendingCleanup = {
  fingerprint: 'abc123',
  deadlineMs: 60_000,
  tabId: 7,
}

describe('decideCleanup', () => {
  it('clears when the clipboard still holds the copied token', () => {
    expect(
      decideCleanup({
        pending,
        clipboardFingerprint: 'abc123',
        permissionGranted: true,
      })
    ).toBe('clear')
  })

  it('leaves unrelated clipboard content untouched', () => {
    expect(
      decideCleanup({
        pending,
        clipboardFingerprint: 'zzz999',
        permissionGranted: true,
      })
    ).toBe('keep-unrelated')
  })

  it('leaves an empty clipboard untouched', () => {
    expect(
      decideCleanup({
        pending,
        clipboardFingerprint: null,
        permissionGranted: true,
      })
    ).toBe('keep-unrelated')
  })

  it('drops the record when the permission was revoked', () => {
    expect(
      decideCleanup({
        pending,
        clipboardFingerprint: 'abc123',
        permissionGranted: false,
      })
    ).toBe('drop')
  })

  it('drops the record when nothing is pending anymore', () => {
    expect(
      decideCleanup({
        pending: undefined,
        clipboardFingerprint: 'abc123',
        permissionGranted: true,
      })
    ).toBe('drop')
  })
})

describe('formatCountdown', () => {
  it('uses seconds below one minute', () => {
    expect(formatCountdown(42_000)).toBe('42s')
    expect(formatCountdown(59_001)).toBe('1:00')
  })

  it('uses minutes and seconds for longer spans', () => {
    expect(formatCountdown(150_000)).toBe('2:30')
    expect(formatCountdown(300_000)).toBe('5:00')
  })

  it('shows the boundary values the same way everywhere: 59s, 1:00, 9:59', () => {
    expect(formatCountdown(59_000)).toBe('59s')
    expect(formatCountdown(60_000)).toBe('1:00')
    expect(formatCountdown(599_000)).toBe('9:59')
  })

  it('never shows 10:00 or more, so a 10 minute delay starts at 9:59', () => {
    expect(formatCountdown(600_000)).toBe('9:59')
    expect(formatCountdown(3_600_000)).toBe('9:59')
    expect(formatCountdown(598_001)).toBe('9:59')
    expect(formatCountdown(598_000)).toBe('9:58')
  })

  it('never goes negative', () => {
    expect(formatCountdown(-5_000)).toBe('0s')
  })
})

describe('cleanupLabel', () => {
  it('states the scheduled time for screen readers', () => {
    expect(cleanupLabel(42_000)).toBe('Clipboard cleanup scheduled in 42 seconds')
  })
})

describe('fingerprintOf', () => {
  it('is stable, short and does not contain the token', async () => {
    const token = 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.'
    const first = await fingerprintOf(token)

    expect(first).toMatch(/^[0-9a-f]{16}$/)
    expect(first).toBe(await fingerprintOf(token))
    expect(first).not.toContain(token)
  })

  it('differs for different tokens', async () => {
    expect(await fingerprintOf('synthetic-a')).not.toBe(await fingerprintOf('synthetic-b'))
  })
})

describe(countdownTone, () => {
  it('is green while more than 30 seconds are left', () => {
    expect(countdownTone(300_000)).toBe('safe')
    expect(countdownTone(30_001)).toBe('safe')
  })

  it('turns amber for the final 30 seconds', () => {
    expect(countdownTone(30_000)).toBe('warning')
    expect(countdownTone(10_001)).toBe('warning')
  })

  it('turns red for the final 10 seconds, also past zero', () => {
    expect(countdownTone(10_000)).toBe('critical')
    expect(countdownTone(-1_000)).toBe('critical')
  })
})
