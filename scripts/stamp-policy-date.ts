// Puts the date of the policy's last change into its "Last updated:" line, so nobody has to remember to edit it.
// Publish docs runs it on the copy it sends to the website: node scripts/stamp-policy-date.ts <file> <YYYY-MM-DD>
import { readFileSync, writeFileSync } from 'node:fs'

const DATE_LINE = /^Last updated: .*$/m
const DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Sets the "Last updated:" line. An existing line is replaced. Without one, the line goes under the first heading,
 * set apart by blank lines. The rest of the text is not touched.
 */
export function stampPolicyDate(markdown: string, date: string): string {
  if (!DATE.test(date)) {
    throw new Error(`Expected a date like 2026-12-15, got "${date}"`)
  }

  const line = `Last updated: ${date}`

  if (DATE_LINE.test(markdown)) {
    return markdown.replace(DATE_LINE, line)
  }

  const heading = /^# .*\n/m.exec(markdown)

  if (!heading) {
    throw new Error('The policy has no first heading to put the date under')
  }

  const end = heading.index + heading[0].length

  return `${markdown.slice(0, end)}\n${line}\n${markdown.slice(end)}`
}

if (import.meta.main) {
  const [file, date] = process.argv.slice(2)

  if (!file || !date) {
    throw new Error('Usage: node scripts/stamp-policy-date.ts <file> <YYYY-MM-DD>')
  }
  writeFileSync(file, stampPolicyDate(readFileSync(file, 'utf8'), date))
}
