/**
 * A neutral count next to a title: Allowed websites, Related hosts, Detected tokens. The badge is decoration for sighted
 * readers; the title says what is counted, so the number is read as part of the heading.
 */
export function CountBadge({ count }: { count: number }) {
  return <span className="count-badge">{count}</span>
}
