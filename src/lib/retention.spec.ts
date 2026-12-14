import { withinRetention } from './retention'
import { TokenRecord } from './token-store'

const record = (token: string, lastSeen: number): TokenRecord => ({
  token,
  sources: ['local-storage'],
  firstSeen: 0,
  lastSeen,
})

describe('withinRetention', () => {
  const now = 10 * 60_000
  const list = [record('recent', now - 30_000), record('stale', now - 6 * 60_000)]

  it('drops entries older than the window, measured from lastSeen', () => {
    expect(withinRetention(list, now, 5 * 60_000).map((item) => item.token)).toEqual(['recent'])
  })

  it('keeps everything for browser-session retention', () => {
    expect(withinRetention(list, now, null)).toEqual(list)
  })

  it('keeps an entry exactly at the boundary', () => {
    expect(withinRetention([record('edge', now - 60_000)], now, 60_000)).toHaveLength(1)
  })
})
