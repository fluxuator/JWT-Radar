/**
 * Sites that gained a related host between two stored maps (site pattern to related origins). A page of such a site
 * needs a reload before its requests to the new host are read, so the background marks its open tabs.
 */
export function sitesWithNewRelatedHosts(
  before: Record<string, string[]> | undefined,
  after: Record<string, string[]> | undefined
): string[] {
  return Object.entries(after ?? {})
    .filter(([site, hosts]) => {
      const known = new Set(before?.[site] ?? [])

      return hosts.some((host) => !known.has(host))
    })
    .map(([site]) => site)
}
