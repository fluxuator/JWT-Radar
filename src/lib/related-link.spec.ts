import { relatedHashFor, sitePatternFromHash } from './related-link'

describe(relatedHashFor, () => {
  it('names the site pattern, so Settings can match it exactly', () => {
    const hash = relatedHashFor('https://oms-uat.example.com')

    expect(hash.startsWith('#related=')).toBe(true)
    expect(sitePatternFromHash(hash)).toBe('https://oms-uat.example.com/*')
  })
})

describe(sitePatternFromHash, () => {
  it('returns null for other hashes and for an empty value', () => {
    expect(sitePatternFromHash('')).toBeNull()
    expect(sitePatternFromHash('#site-added')).toBeNull()
    expect(sitePatternFromHash('#related=')).toBeNull()
  })

  it('returns null for a value that is not valid percent encoding', () => {
    expect(sitePatternFromHash('#related=%E0%A4%A')).toBeNull()
  })
})
