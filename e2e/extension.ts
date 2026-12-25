import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

export const DIST = join(root, 'dist')
export const TEST_EXTENSION = join(root, 'coverage', '.extension')

/**
 * A copy of the built extension for the tests, with one change: the test origins are granted in the manifest. In the
 * product the user grants a site through Chrome's permission prompt, which no script can answer. Everything else,
 * the code, the service worker, the content scripts, is the build in dist/ untouched.
 */
export function prepareExtension(): string {
  if (!existsSync(join(DIST, 'manifest.json'))) {
    throw new Error('dist/manifest.json is missing. Run `pnpm build:dev` first.')
  }

  rmSync(TEST_EXTENSION, { recursive: true, force: true })
  mkdirSync(TEST_EXTENSION, { recursive: true })
  cpSync(DIST, TEST_EXTENSION, { recursive: true })

  const path = join(TEST_EXTENSION, 'manifest.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>

  manifest.host_permissions = ['http://localhost/*']
  manifest.permissions = [...(manifest.permissions as string[]), 'clipboardWrite', 'clipboardRead']
  writeFileSync(path, JSON.stringify(manifest, null, 2))

  return TEST_EXTENSION
}
