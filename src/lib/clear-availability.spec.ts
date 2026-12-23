import { clearAvailability, touchesClearAvailability } from './clear-availability'

describe(clearAvailability, () => {
  it('has nothing to clear in an empty session', () => {
    expect(clearAvailability({})).toEqual({ tokens: false, copied: false })
  })

  it('offers clearing tokens only when a tab has at least one token', () => {
    expect(
      clearAvailability({
        'tokens:1': {
          origin: 'https://a.example.test',
          tokens: [],
        },
      }).tokens
    ).toBe(false)
    expect(
      clearAvailability({
        'tokens:1': {
          origin: 'https://a.example.test',
          tokens: [{}],
        },
      }).tokens
    ).toBe(true)
  })

  it('ignores other session keys and malformed tab entries', () => {
    expect(
      clearAvailability({
        'reload:1': true,
        'tokens:2': null,
        'tokens:3': { tokens: 'x' },
      }).tokens
    ).toBe(false)
  })

  it('offers clearing the copied token while a cleanup is pending', () => {
    expect(
      clearAvailability({
        'clipboard:pending': {
          fingerprint: 'abc',
          tabId: 1,
        },
      }).copied
    ).toBe(true)
  })
})

describe(touchesClearAvailability, () => {
  it('reacts to tab tokens and the pending cleanup only', () => {
    expect(touchesClearAvailability({ 'tokens:4': {} })).toBe(true)
    expect(touchesClearAvailability({ 'clipboard:pending': {} })).toBe(true)
    expect(touchesClearAvailability({ 'reload:4': true })).toBe(false)
  })
})
