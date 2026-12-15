import {
  cleanupLabel,
  countdownColor,
  decideCleanup,
  fingerprintOf,
  formatCountdown,
  PendingCleanup,
} from './clipboard-cleanup'

const pending: PendingCleanup = { fingerprint: 'abc123', deadlineMs: 60_000, tabId: 7 }

describe('decideCleanup', () => {
  it('clears when the clipboard still holds the copied token', () => {
    expect(decideCleanup({ pending, clipboardFingerprint: 'abc123', permissionGranted: true })).toBe('clear')
  })

  it('leaves unrelated clipboard content untouched', () => {
    expect(decideCleanup({ pending, clipboardFingerprint: 'zzz999', permissionGranted: true })).toBe('keep-unrelated')
  })

  it('leaves an empty clipboard untouched', () => {
    expect(decideCleanup({ pending, clipboardFingerprint: null, permissionGranted: true })).toBe('keep-unrelated')
  })

  it('drops the record when the permission was revoked', () => {
    expect(decideCleanup({ pending, clipboardFingerprint: 'abc123', permissionGranted: false })).toBe('drop')
  })

  it('drops the record when nothing is pending anymore', () => {
    expect(decideCleanup({ pending: undefined, clipboardFingerprint: 'abc123', permissionGranted: true })).toBe('drop')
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

describe('countdownColor', () => {
  const TOTAL = 60_000

  it('is pure green at the start and reaches yellow, orange and red at 30, 20 and 10 seconds', () => {
    expect(countdownColor(60_000, TOTAL)).toBe(
      'color-mix(in srgb, var(--countdown-green) 100%, var(--countdown-yellow))'
    )
    expect(countdownColor(30_000, TOTAL)).toBe('color-mix(in srgb, var(--countdown-green) 0%, var(--countdown-yellow))')
    expect(countdownColor(20_000, TOTAL)).toBe(
      'color-mix(in srgb, var(--countdown-yellow) 0%, var(--countdown-orange))'
    )
    expect(countdownColor(10_000, TOTAL)).toBe('var(--countdown-red)')
  })

  it('blends between the stops instead of switching', () => {
    // 45 s is halfway between green (60 s) and yellow (30 s).
    expect(countdownColor(45_000, TOTAL)).toBe(
      'color-mix(in srgb, var(--countdown-green) 50%, var(--countdown-yellow))'
    )
  })

  it('stays red for the final seconds, also past zero', () => {
    expect(countdownColor(5_000, TOTAL)).toBe('var(--countdown-red)')
    expect(countdownColor(-1_000, TOTAL)).toBe('var(--countdown-red)')
  })

  it('scales the stops with another configured timeout', () => {
    // 5 minutes: yellow at 150 s, orange at 100 s, red from 50 s.
    expect(countdownColor(150_000, 300_000)).toBe(countdownColor(30_000, TOTAL))
    expect(countdownColor(50_000, 300_000)).toBe('var(--countdown-red)')
  })
})
