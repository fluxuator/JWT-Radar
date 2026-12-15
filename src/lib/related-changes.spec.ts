import { sitesWithNewRelatedHosts } from './related-changes'

const SITE = 'https://app.example.test/*'
const OTHER = 'https://other.example.test/*'

describe(sitesWithNewRelatedHosts, () => {
  it('names a site that gained a host', () => {
    expect(sitesWithNewRelatedHosts({}, { [SITE]: ['https://api.example.test'] })).toEqual([SITE])
    expect(
      sitesWithNewRelatedHosts(
        { [SITE]: ['https://api.example.test'] },
        { [SITE]: ['https://api.example.test', 'https://auth.example.test'] }
      )
    ).toEqual([SITE])
  })

  it('ignores sites that kept or lost hosts', () => {
    expect(
      sitesWithNewRelatedHosts(
        { [SITE]: ['https://api.example.test'], [OTHER]: ['https://a.example.test', 'https://b.example.test'] },
        { [SITE]: ['https://api.example.test'], [OTHER]: ['https://a.example.test'] }
      )
    ).toEqual([])
  })

  it('treats a missing map as empty', () => {
    expect(sitesWithNewRelatedHosts(undefined, undefined)).toEqual([])
    expect(sitesWithNewRelatedHosts(undefined, { [SITE]: ['https://api.example.test'] })).toEqual([SITE])
  })
})
