// Builds the "what changed since the last store release" text for the Chrome Web Store description. The store has
// no field for it, so the text is pasted into the description by hand. Reads the commits since a tag on origin/main
// and writes one line per user-facing change to release/store-assets/whats-new.txt. The lines are the same titles
// that CHANGELOG.md uses, so the store text never shows more than the changelog does.
// Usage: node scripts/store-whats-new.ts [fromTag=latest release tag] [maxChars=1500]
// Pass the version that is live in the store as fromTag, because the store may lag behind the newest tag.
// The GitHub address comes from GITHUB_SERVER_URL and GITHUB_REPOSITORY when they are set (GitHub Actions), and
// otherwise from the origin remote.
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

/**
 * The web address of the repository. GitHub Actions sets GITHUB_SERVER_URL and GITHUB_REPOSITORY, so those win.
 * On a local machine the address is read from the origin remote, over HTTPS or SSH.
 */
export function repoUrl(env: Record<string, string | undefined>, originUrl: string | undefined): string {
  if (env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY) {
    return `${env.GITHUB_SERVER_URL.replace(/\/+$/, '')}/${env.GITHUB_REPOSITORY}`
  }

  const match =
    originUrl === undefined
      ? null
      : /^(?:https?:\/\/|ssh:\/\/git@|git@)([^/:]+)[/:](.+?)(?:\.git)?\/?$/.exec(originUrl.trim())

  if (!match) {
    throw new Error(
      'Cannot find the repository address: set GITHUB_SERVER_URL and GITHUB_REPOSITORY, or add an origin remote'
    )
  }

  return `https://${match[1]}/${match[2]}`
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

function readOrigin(): string | undefined {
  try {
    return execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim()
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
  const origin = readOrigin()
  const repo = repoUrl(process.env, origin)
  const subjects = execFileSync('git', ['log', '--format=%s', `${fromTag}..origin/main`], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
  const changes = subjects.map(parseSubject).filter((change) => change !== null)
  const text = formatWhatsNew(changes, maxChars, `${repo}/blob/main/CHANGELOG.md`)

  mkdirSync('release/store-assets', { recursive: true })
  writeFileSync('release/store-assets/whats-new.txt', `${text}\n`)
  process.stdout.write(`${text}\n`)
}
