import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, Plugin } from 'vite'

const root = import.meta.dirname

// Local test builds only. EXTENSION_VERSION=1.2.0.5 pnpm build writes that version into dist/manifest.json.
// pnpm build:dev (DEV_BUILD=1) numbers each build as <manifest version>.<n>, with n kept in .dev-build-number.
// The committed manifest is never changed; release builds set neither variable. Chrome accepts up to four
// dot-separated integers (no pre-release suffix), so the value must look like that.
const isChromeVersion = (value: string): boolean =>
  /^\d+(\.\d+){0,3}$/.test(value) && value.split('.').every((part) => Number(part) <= 65535)

const devBuildCounter = resolve(root, '.dev-build-number')

/** Next local build number: the counter file holds the last one used, and a missing or broken file starts at 1. */
function nextDevVersion(): string {
  const base = (JSON.parse(readFileSync(resolve(root, 'public/manifest.json'), 'utf8')) as { version: string }).version
  const previous = existsSync(devBuildCounter) ? Number(readFileSync(devBuildCounter, 'utf8').trim()) : 0
  const next = (Number.isInteger(previous) && previous > 0 ? previous : 0) + 1

  writeFileSync(devBuildCounter, `${next}\n`)

  return `${base}.${next}`
}

const versionOverride: Plugin = {
  name: 'jwt-radar-version-override',
  apply: 'build',
  closeBundle() {
    const requested = process.env.EXTENSION_VERSION
    const version = requested ?? (process.env.DEV_BUILD === '1' ? nextDevVersion() : undefined)

    if (!version) {
      return
    }
    if (!isChromeVersion(version)) {
      throw new Error(`EXTENSION_VERSION "${version}" is not a Chrome version (up to four integers, each 0 to 65535)`)
    }

    const manifestPath = resolve(root, 'dist/manifest.json')
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { version: string }

    manifest.version = version
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  },
}

// Vite mirrors the source tree for HTML entries (dist/src/popup/popup.html). Lift that folder so
// the manifest paths stay short: dist/popup/popup.html, dist/devtools/devtools.html, and so on.
const liftHtmlEntries: Plugin = {
  name: 'jwt-radar-lift-html-entries',
  apply: 'build',
  closeBundle() {
    const nested = resolve(root, 'dist/src')

    if (!existsSync(nested)) {
      return
    }
    for (const entry of readdirSync(nested)) {
      renameSync(join(nested, entry), join(root, 'dist', entry))
    }
    rmSync(nested, { recursive: true, force: true })
  },
}

// The project license ships inside the extension next to THIRD-PARTY-NOTICES.txt (copied from public/).
const copyLicense: Plugin = {
  name: 'jwt-radar-copy-license',
  apply: 'build',
  closeBundle() {
    copyFileSync(resolve(root, 'LICENSE'), resolve(root, 'dist/LICENSE'))
  },
}

export default defineConfig({
  publicDir: 'public',
  plugins: [liftHtmlEntries, copyLicense, versionOverride],
  // Preact components in .tsx files. The automatic runtime imports from 'preact/jsx-runtime', so no import is needed.
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Source maps only for the end-to-end coverage build (E2E_COVERAGE=1). Release builds ship without them.
    sourcemap: process.env.E2E_COVERAGE === '1',
    // Matches manifest minimum_chrome_version. Output must not need syntax newer than the floor.
    target: 'chrome120',
    rolldownOptions: {
      input: {
        background: resolve(root, 'src/background/index.ts'),
        content: resolve(root, 'src/content/index.ts'),
        popup: resolve(root, 'src/popup/popup.html'),
        devtools: resolve(root, 'src/devtools/devtools.html'),
        panel: resolve(root, 'src/panel/panel.html'),
        options: resolve(root, 'src/options/options.html'),
        offscreen: resolve(root, 'src/offscreen/offscreen.html'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
})
