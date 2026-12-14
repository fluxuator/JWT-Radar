// Cheap pre-filter used by the content script. It has no imports on purpose: the content script
// must stay a single classic script. The background re-validates everything with parseJwt.

export const MAX_CANDIDATE_LENGTH = 16 * 1024
export const MAX_CANDIDATES_PER_SCAN = 50

export function prefilterCandidates(values: Iterable<unknown>): string[] {
  const seen = new Set<string>()

  for (const value of values) {
    if (seen.size >= MAX_CANDIDATES_PER_SCAN) {
      break
    }
    if (typeof value !== 'string' || value.length > MAX_CANDIDATE_LENGTH || !value.startsWith('eyJ')) {
      continue
    }
    if (value.split('.').length === 3) {
      seen.add(value)
    }
  }

  return [...seen]
}
