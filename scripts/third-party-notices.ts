// Writes public/THIRD-PARTY-NOTICES.txt from the installed production dependency tree.
//   node scripts/third-party-notices.ts         regenerates the file (run after a dependency change)
//   node scripts/third-party-notices.ts check   fails when the committed file is out of date (CI)
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUTPUT = 'public/THIRD-PARTY-NOTICES.txt'
const APACHE_TERMS = 'node_modules/typescript/LICENSE.txt'
// Declared here so the notice says what ships. temporal-spec holds TypeScript types only: its index.js is empty.
const NOT_IN_BUNDLE = new Set(['temporal-spec'])
// Icon shapes copied by hand into the shared icons of @fluxuator/plugwright. They are not dependencies, so their license texts are kept in
// scripts/licenses, copied unchanged from the npm packages named here.
const COPIED_ASSETS = [
  {
    name: 'Octicons',
    license: 'MIT',
    what: 'the GitHub mark',
    file: 'scripts/licenses/octicons.txt',
  },
  {
    name: 'Lucide',
    license: 'ISC, and MIT for the icons derived from Feather',
    what: 'the other icons',
    file: 'scripts/licenses/lucide.txt',
  },
]

interface Listed {
  name?: string
  from?: string
  version: string
  path: string
  dependencies?: Record<string, Listed>
}

function collect(node: Listed, found: Map<string, Listed>): void {
  // The key is the package name. A peer dependency is listed again under its parent, so duplicates are skipped.
  for (const [name, dependency] of Object.entries(node.dependencies ?? {})) {
    const key = `${name}@${dependency.version}`

    if (!found.has(key)) {
      found.set(key, { ...dependency, name })
      collect(dependency, found)
    }
  }
}

// Packages spell the file as LICENSE or license. Linux, unlike macOS, tells them apart.
function licenseFile(path: string): string {
  const name = readdirSync(path).find((file) => file.toLowerCase() === 'license')

  return join(path, name ?? 'LICENSE')
}

function build(): string {
  const raw = execFileSync('pnpm', ['ls', '--prod', '--depth', 'Infinity', '--json'], { encoding: 'utf8' })
  const [root] = JSON.parse(raw) as Listed[]
  const found = new Map<string, Listed>()

  collect(root, found)

  const packages = [...found.values()].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
  const sections = packages.map((entry) => {
    const manifest = JSON.parse(readFileSync(join(entry.path, 'package.json'), 'utf8')) as { license: string }
    const text = readFileSync(licenseFile(entry.path), 'utf8').trim()
    const shipped = NOT_IN_BUNDLE.has(entry.name ?? '')
      ? 'types only, no code in the extension'
      : 'bundled in the extension'

    return [
      '='.repeat(78),
      `${entry.name} ${entry.version} (${manifest.license}; ${shipped})`,
      '='.repeat(78),
      '',
      text,
      '',
    ].join('\n')
  })
  const copied = COPIED_ASSETS.map((asset) =>
    [
      '='.repeat(78),
      `${asset.name} (${asset.license}; ${asset.what}, copied into the extension)`,
      '='.repeat(78),
      '',
      readFileSync(asset.file, 'utf8').trim(),
      '',
    ].join('\n')
  )
  const apache = readFileSync(APACHE_TERMS, 'utf8').trim()

  return [
    'JWT Radar third-party notices',
    '',
    'JWT Radar bundles the open-source packages below. Each is listed with its own license text, copied',
    'unchanged from the installed package. No NOTICE file is distributed by any of them. After the packages come',
    'the icon shapes that were copied into the extension by hand, with the license text of their source.',
    '',
    ...sections,
    ...copied,
    '='.repeat(78),
    'Apache License 2.0, full terms (applies to temporal-spec)',
    '='.repeat(78),
    '',
    apache,
    '',
  ].join('\n')
}

// License files may use CRLF. The committed notice uses LF, so the check compares the same line endings.
const content = build().replaceAll('\r\n', '\n')

function readCurrent(): string {
  try {
    return readFileSync(OUTPUT, 'utf8')
  } catch {
    return ''
  }
}

if (process.argv[2] === 'check') {
  if (readCurrent() !== content) {
    throw new Error(`${OUTPUT} is out of date. Run: node scripts/third-party-notices.ts`)
  }
  process.stdout.write(`${OUTPUT} is up to date\n`)
} else {
  writeFileSync(OUTPUT, content)
  process.stdout.write(`wrote ${OUTPUT}\n`)
}
