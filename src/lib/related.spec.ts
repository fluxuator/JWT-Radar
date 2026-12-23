import { effectiveRelatedBySite, rangeEntry, RelatedRangeMap, releasableOrigins, siteRelatedOrigins } from './related'

const SITE = 'http://localhost:3000/*'

describe('siteRelatedOrigins', () => {
  it('counts overlapping single hosts and ranges once', () => {
    const origins = { [SITE]: ['http://localhost:8001'] }
    const ranges: RelatedRangeMap = {
      [SITE]: [
        {
          origin: 'http://localhost',
          start: 8000,
          end: 8002,
        },
      ],
    }

    expect(siteRelatedOrigins(SITE, origins, ranges)).toEqual([
      'http://localhost:8001',
      'http://localhost:8000',
      'http://localhost:8002',
    ])
  })

  it('counts two overlapping ranges by their union', () => {
    const ranges: RelatedRangeMap = {
      [SITE]: [
        {
          origin: 'http://localhost',
          start: 8000,
          end: 8005,
        },
        {
          origin: 'http://localhost',
          start: 8003,
          end: 8008,
        },
      ],
    }

    expect(siteRelatedOrigins(SITE, {}, ranges)).toHaveLength(9)
  })
})

describe('releasableOrigins', () => {
  const before = {
    origins: { [SITE]: ['http://localhost:8001'] },
    ranges: {
      [SITE]: [
        {
          origin: 'http://localhost',
          start: 8000,
          end: 8002,
        },
      ],
    },
  }
  const grantsWithRelated = [SITE, 'http://localhost:8000/*', 'http://localhost:8001/*', 'http://localhost:8002/*']

  it('releases the ports of a removed range that nothing else needs', () => {
    const after = {
      origins: before.origins,
      ranges: { [SITE]: [] },
    }

    expect(
      releasableOrigins(['http://localhost:8000', 'http://localhost:8002'], before, after, grantsWithRelated)
    ).toEqual(['http://localhost:8000', 'http://localhost:8002'])
  })

  it('keeps a port that an independently added host still lists', () => {
    const after = {
      origins: before.origins,
      ranges: { [SITE]: [] },
    }

    expect(releasableOrigins(['http://localhost:8001'], before, after, grantsWithRelated)).toEqual([])
  })

  it('keeps a port that another site still lists through its own range', () => {
    const other = 'http://localhost:4000/*'
    const after = {
      origins: before.origins,
      ranges: {
        [SITE]: [],
        [other]: [
          {
            origin: 'http://localhost',
            start: 8000,
            end: 8000,
          },
        ],
      },
    }

    expect(releasableOrigins(['http://localhost:8000'], before, after, [...grantsWithRelated, other])).toEqual([])
  })

  it('keeps an origin that a website the user added still covers', () => {
    const wildcardSite = 'https://*.example.com/*'
    const removed = {
      origins: { [SITE]: ['https://api.example.com'] },
      ranges: {},
    }
    const after = {
      origins: { [SITE]: [] },
      ranges: {},
    }
    const grants = [SITE, wildcardSite, 'https://api.example.com/*']

    expect(releasableOrigins(['https://api.example.com'], removed, after, grants)).toEqual([])
  })
})

describe('effectiveRelatedBySite', () => {
  it('lists every site that has a single host or a range', () => {
    const result = effectiveRelatedBySite(
      { a: ['https://x.test'] },
      {
        b: [
          {
            origin: 'http://localhost',
            start: 1,
            end: 2,
          },
        ],
      }
    )

    expect(Object.keys(result).sort()).toEqual(['a', 'b'])
  })
})

describe('rangeEntry', () => {
  it('reads a port range as its origin and bounds, HTTP for localhost', () => {
    expect(rangeEntry('localhost:8000-8005')).toEqual({
      origin: 'http://localhost',
      start: 8000,
      end: 8005,
    })
  })

  it('returns null for a single host, which is not a range', () => {
    expect(rangeEntry('localhost:8000')).toBeNull()
  })

  it('returns null for a range whose host is a wildcard', () => {
    expect(rangeEntry('*:8000-8005')).toBeNull()
  })
})
