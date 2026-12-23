import {
  addToken,
  DUPLICATE_WINDOW_MS,
  isRecentDuplicate,
  latestToken,
  MAX_TOKENS_PER_TAB,
  sortForDisplay,
  TokenRecord,
} from './token-store'

describe('addToken', () => {
  it('merges an identical token and keeps the original firstSeen', () => {
    const first = addToken([], 'tok-a', 'header', 1000)
    const second = addToken(first, 'tok-a', 'local-storage', 2000)

    expect(second).toHaveLength(1)
    expect(second[0]).toMatchObject({
      firstSeen: 1000,
      lastSeen: 2000,
      sources: ['header', 'local-storage'],
    })
  })

  it('does not duplicate a source that is already recorded', () => {
    const list = addToken(addToken([], 'tok-a', 'header', 1), 'tok-a', 'header', 2)

    expect(list[0].sources).toEqual(['header'])
  })

  it('does not mutate the input list', () => {
    const input: TokenRecord[] = []

    addToken(input, 'tok-a', 'header', 1)
    expect(input).toHaveLength(0)
  })

  it('drops the oldest token by firstSeen when over the cap', () => {
    let list: TokenRecord[] = []

    for (let i = 0; i < MAX_TOKENS_PER_TAB; i += 1) {
      list = addToken(list, `tok-${i}`, 'header', i + 1)
    }

    const next = addToken(list, 'tok-new', 'header', 1000)

    expect(next).toHaveLength(MAX_TOKENS_PER_TAB)
    expect(next.some((record) => record.token === 'tok-0')).toBe(false)
    expect(next.some((record) => record.token === 'tok-new')).toBe(true)
  })
})

describe('latestToken', () => {
  it('returns the record with the greatest lastSeen', () => {
    let list = addToken([], 'old', 'header', 1)

    list = addToken(list, 'new', 'header', 5)
    list = addToken(list, 'old', 'local-storage', 9)
    expect(latestToken(list)?.token).toBe('old')
  })

  it('returns undefined for an empty list', () => {
    expect(latestToken([])).toBeUndefined()
  })
})

describe('sortForDisplay', () => {
  it('orders the newest first seen token first', () => {
    const list = [
      {
        token: 'a',
        sources: ['header'],
        firstSeen: 1,
        lastSeen: 1,
      },
      {
        token: 'b',
        sources: ['header'],
        firstSeen: 3,
        lastSeen: 3,
      },
    ] satisfies TokenRecord[]

    expect(sortForDisplay(list).map((r) => r.token)).toEqual(['b', 'a'])
  })
})

describe('isRecentDuplicate', () => {
  const list = addToken([], 'tok-a', 'header', 1000)

  it('is true for the same token and source inside the window', () => {
    expect(isRecentDuplicate(list, 'tok-a', 'header', 1000 + DUPLICATE_WINDOW_MS - 1)).toBe(true)
  })

  it('is false once the window has passed, so lastSeen keeps moving for retention', () => {
    expect(isRecentDuplicate(list, 'tok-a', 'header', 1000 + DUPLICATE_WINDOW_MS)).toBe(false)
  })

  it('is false for a new source of the same token, so the source is still added', () => {
    expect(isRecentDuplicate(list, 'tok-a', 'local-storage', 1001)).toBe(false)
  })

  it('is false for a token that is not in the list', () => {
    expect(isRecentDuplicate(list, 'tok-b', 'header', 1001)).toBe(false)
  })
})
