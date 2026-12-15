// Builds the "what changed since the last store release" text for the Chrome Web Store description. The store has
// no field for it, so the text is pasted into the description by hand. Reads the commits since a tag on origin/main
// and writes one line per user-facing change to release/store-assets/whats-new.txt. The lines are the same titles
// that CHANGELOG.md uses, so the store text never shows more than the changelog does.
// Usage: node scripts/store-whats-new.ts [fromTag=1.3.1] [maxChars=1500]
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

export interface Change {
  type: string
  title: string
  pr?: number
}

const USER_FACING = ['feat', 'fix', 'perf'] as const

/** A conventional commit subject with an optional pull request number, for example `feat(popup): add x (#33)`. */
export function parseSubject(subject: string): Change | null {
  const match = /^(\w+)(?:\([^)]*\))?!?: (.+?)(?: \(#(\d+)\))?$/.exec(subject.trim())

  if (!match) {
    return null
  }

  const [, type, title, pr] = match

  return { type, title, pr: pr ? Number(pr) : undefined }
}

/** Store text has no dashes of the long kind: hyphens only, as the project's writing rules ask. */
export function plain(text: string): string {
  return text.replace(/[\u2013\u2014]/g, '-')
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * Formats the user-facing changes as two short sections, one line each. Other commit types (docs, test, chore, ci)
 * are left out. Lines that do not fit before `maxChars` are dropped, and a pointer to the full changelog is added,
 * so the text never cuts a line in half.
 */
export function formatWhatsNew(changes: Change[], maxChars: number, changelogUrl: string): string {
  const shown = changes.filter((change) => (USER_FACING as readonly string[]).includes(change.type))
  const sections: Array<[string, Change[]]> = [
    ['New', shown.filter((change) => change.type === 'feat')],
    ['Fixed', shown.filter((change) => change.type !== 'feat')],
  ]
  const footer = `Full list: ${changelogUrl}`
  const fits = (lines: string[]) => [...lines, '', footer].join('\n').length <= maxChars
  const entries = sections.flatMap(([heading, items]) =>
    items.map((change, index) => ({ heading: index === 0 ? heading : undefined, change }))
  )
  const lines: string[] = []

  for (const { heading, change } of entries) {
    const line = `- ${sentence(change.title)}`
    let head: string[] = []

    if (heading !== undefined) {
      head = lines.length > 0 ? ['', `${heading}:`] : [`${heading}:`]
    }
    if (!fits([...lines, ...head, line])) {
      break
    }
    lines.push(...head, line)
  }

  return plain([...lines, '', footer].join('\n'))
}

if (import.meta.main) {
  const fromTag = process.argv[2] ?? '1.3.1'
  const maxChars = Number(process.argv[3] ?? 1500)
  const repo = 'https://github.com/fluxuator/JWT-Radar'
  const subjects = execFileSync('git', ['log', '--format=%s', `${fromTag}..origin/main`], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
  const changes = subjects.map(parseSubject).filter((change) => change !== null)
  const text = formatWhatsNew(changes, maxChars, `${repo}/blob/main/CHANGELOG.md`)

  mkdirSync('release/store-assets', { recursive: true })
  writeFileSync('release/store-assets/whats-new.txt', `${text}\n`)
  process.stdout.write(`${text}\n`)
}
