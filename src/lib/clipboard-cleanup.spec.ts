import { cleanupLabel, decideCleanup, fingerprintOf, PendingCleanup } from './clipboard-cleanup'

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
