// One release version, written to package.json and the Chrome manifest.
//   node scripts/version.ts set 1.2.3   writes the version into both files (release prepare step)
//   node scripts/version.ts check       fails when the files differ or Chrome would reject the version (CI and release)
import { readFileSync, writeFileSync } from 'node:fs'

const FILES = ['package.json', 'public/manifest.json']
const SEMVER_CORE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const CHROME_PART_MAX = 65535

/** Chrome's manifest version: dot-separated integers, each from 0 to 65535. The release uses plain x.y.z. */
export function isChromeVersion(version: string): boolean {
  const match = SEMVER_CORE.exec(version)

  return match?.slice(1).every((part) => Number(part) <= CHROME_PART_MAX) ?? false
}

function readVersion(file: string): string {
  const version: unknown = (JSON.parse(readFileSync(file, 'utf8')) as { version?: unknown }).version

  if (typeof version !== 'string') {
    throw new Error(`version: no "version" string in ${file}`)
  }

  return version
}

function set(version: string): void {
  if (!isChromeVersion(version)) {
    throw new Error(`version: "${version}" is not a valid Chrome version (x.y.z, each part 0 to 65535)`)
  }

  for (const file of FILES) {
    const source = readFileSync(file, 'utf8')
    const next = source.replace(/^(\s*"version":\s*)"[^"]*"/m, `$1"${version}"`)

    if (next === source && !source.includes(`"version": "${version}"`)) {
      throw new Error(`version: no "version" field found in ${file}`)
    }
    writeFileSync(file, next)
  }
}

function check(): void {
  const versions = FILES.map((file) => [file, readVersion(file)] as const)

  for (const [file, version] of versions) {
    if (!isChromeVersion(version)) {
      throw new Error(`version: ${file} has "${version}", which Chrome rejects (x.y.z, each part 0 to 65535)`)
    }
  }

  const [first] = versions

  for (const [file, version] of versions) {
    if (version !== first[1]) {
      throw new Error(`version: ${file} is ${version}, but ${first[0]} is ${first[1]}`)
    }
  }

  process.stdout.write(`version: ${first[1]} in ${FILES.join(' and ')}\n`)
}

const [command, value] = process.argv.slice(2)

if (command === 'set' && value) {
  set(value)
} else if (command === 'check') {
  check()
} else {
  throw new Error('usage: node scripts/version.ts set <x.y.z> | check')
}
