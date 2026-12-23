// Builds the "what changed since the last store release" text for the Chrome Web Store description. The store has
// no field for it, so the text is pasted into the description by hand. Reads the commits from a tag up to a ref and
// writes one line per user-facing change to release/store-assets/whats-new.txt.
// Each line comes from the "Store notes" section of the pull request, written for users. A pull request without that
// section falls back to its commit title (feat, fix and perf only), and "none" leaves a pull request out.
// Usage: node scripts/store-whats-new.ts [fromTag=latest release tag] [maxChars=1500] [toRef=origin/main]
// Pass the version that is live in the store as fromTag, because the store may lag behind the newest tag.
// The Store publish workflow runs it with the live store version and the tag it uploads.
// The text links to the full changelog on the website, not to the repository.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

/** The full changelog page on the website. The store text links here, so readers see the same list as the site. */
export const CHANGELOG_PAGE = 'https://www.shkodiak.com/jwt-radar/changelog'

export interface Change {
  type: string
  title: string
  pr?: number
  /** Lines from the pull request's "Store notes" section. An empty list means the pull request says "none". */
  notes?: string[]
}

const USER_FACING = ['feat', 'fix', 'perf'] as const

/** A conventional commit subject with an optional pull request number, for example `feat(popup): add x (#33)`. */
export function parseSubject(subject: string): Change | null {
  const match = /^(\w+)(?:\([^)]*\))?!?: (.+?)(?: \(#(\d+)\))?$/.exec(subject.trim())

  if (!match) {
    return null
  }

  const [, type, title, pr] = match

  return {
    type,
    title,
    pr: pr ? Number(pr) : undefined,
  }
}

const NO_NOTES = /^(none|n\/a|no|-)\.?$/i

/**
 * The bullet lines under a "Store notes" heading of a pull request body, or undefined when there is no such heading.
 * A section that holds only "none" gives an empty list: the change is not for users.
 */
export function parseStoreNotes(body: string | undefined): string[] | undefined {
  const match = /^#{1,6}\s*store notes\s*$/im.exec(body ?? '')

  if (!match || body === undefined) {
    return undefined
  }

  const section = body.slice(match.index + match[0].length).split(/^#{1,6}\s/m)[0]
  const lines = section
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('<!--') && !line.endsWith('-->'))
  const bullets = lines.filter((line) => /^[-*]\s+\S/.test(line)).map((line) => line.replace(/^[-*]\s+/, '').trim())

  if (bullets.length > 0) {
    return bullets.filter((line) => !NO_NOTES.test(line))
  }

  return lines.every((line) => NO_NOTES.test(line)) ? [] : lines
}

/** The highest plain version tag (x.y.z), compared by number. Other tags such as `nightly` are ignored. */
export function latestRelease(tags: string[]): string | undefined {
  const versions = tags.filter((tag) => /^\d+\.\d+\.\d+$/.test(tag))
  const numbers = (version: string) => version.split('.').map(Number)

  versions.sort((a, b) => {
    const [x, y] = [numbers(a), numbers(b)]

    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]
  })

  return versions[0]
}

/** Store text has no dashes of the long kind: hyphens only, as the project's writing rules ask. */
export function plain(text: string): string {
  return text.replace(/[\u2013\u2014]/g, '-')
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The lines one change adds: its store notes when it has them, otherwise its title when it is a feat, fix or perf. */
function linesOf(change: Change): string[] {
  if (change.notes !== undefined) {
    return change.notes
  }

  return (USER_FACING as readonly string[]).includes(change.type) ? [change.title] : []
}

/**
 * Formats the user-facing changes as two short sections, one line each. A change without store notes and of another
 * type (docs, test, chore, ci) is left out. Lines that do not fit before `maxChars` are dropped, and a pointer to the
 * full changelog is added, so the text never cuts a line in half.
 */
export function formatWhatsNew(changes: Change[], maxChars: number, changelogUrl: string): string {
  const lines = (list: Change[]) => list.flatMap(linesOf)
  const sections: Array<[string, string[]]> = [
    ['New', lines(changes.filter((change) => change.type === 'feat'))],
    ['Fixed', lines(changes.filter((change) => change.type !== 'feat'))],
  ]
  const footer = `Full list: ${changelogUrl}`
  const fits = (text: string[]) => [...text, '', footer].join('\n').length <= maxChars
  const entries = sections.flatMap(([heading, items]) =>
    items.map((line, index) => ({ heading: index === 0 ? heading : undefined, line }))
  )
  const out: string[] = []

  for (const { heading, line } of entries) {
    const item = `- ${sentence(line)}`
    let head: string[] = []

    if (heading !== undefined) {
      head = out.length > 0 ? ['', `${heading}:`] : [`${heading}:`]
    }
    if (!fits([...out, ...head, item])) {
      break
    }
    out.push(...head, item)
  }

  return plain([...out, '', footer].join('\n'))
}

/** The store notes of a pull request, or undefined when it has none or GitHub cannot be reached. */
function notesOfPullRequest(number: number): string[] | undefined {
  try {
    const body = execFileSync('gh', ['pr', 'view', String(number), '--json', 'body', '--jq', '.body'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })

    return parseStoreNotes(body)
  } catch {
    return undefined
  }
}

if (import.meta.main) {
  const tags = execFileSync('git', ['tag', '--list'], { encoding: 'utf8' }).split('\n').filter(Boolean)
  const fromTag = process.argv[2] ?? latestRelease(tags)

  if (!fromTag) {
    throw new Error('No release tag found. Pass the store version as the first argument.')
  }

  const maxChars = Number(process.argv[3] ?? 1500)
  const toRef = process.argv[4] ?? 'origin/main'
  const subjects = execFileSync('git', ['log', '--format=%s', `${fromTag}..${toRef}`], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
  const changes = subjects
    .map(parseSubject)
    .filter((change) => change !== null)
    .map((change) => (change.pr === undefined ? change : { ...change, notes: notesOfPullRequest(change.pr) }))
  const text = formatWhatsNew(changes, maxChars, CHANGELOG_PAGE)

  mkdirSync('release/store-assets', { recursive: true })
  writeFileSync('release/store-assets/whats-new.txt', `${text}\n`)
  process.stdout.write(`${text}\n`)
}
