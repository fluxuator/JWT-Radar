import { MAX_CANDIDATE_LENGTH, MAX_CANDIDATES_PER_SCAN, prefilterCandidates } from './candidates'

describe('prefilterCandidates', () => {
  it('keeps eyJ strings with three segments and drops everything else', () => {
    const kept = prefilterCandidates(['eyJhbGci.eyJzdWIi.sig', 'plain', 42, null, 'eyJnotjwt'])

    expect(kept).toEqual(['eyJhbGci.eyJzdWIi.sig'])
  })

  it('drops values longer than the limit', () => {
    const oversized = `eyJ${'a'.repeat(MAX_CANDIDATE_LENGTH)}.b.c`

    expect(prefilterCandidates([oversized])).toEqual([])
  })

  it('removes duplicates within one scan', () => {
    expect(prefilterCandidates(['eyJa.b.c', 'eyJa.b.c'])).toEqual(['eyJa.b.c'])
  })

  it('caps the number of candidates per scan', () => {
    const many = Array.from({ length: MAX_CANDIDATES_PER_SCAN + 10 }, (_, i) => `eyJ${i}.b.c`)

    expect(prefilterCandidates(many)).toHaveLength(MAX_CANDIDATES_PER_SCAN)
  })

  it('returns an empty list for empty input', () => {
    expect(prefilterCandidates([])).toEqual([])
  })
})
