// Zips dist/ into release/jwt-radar-<version>.zip, the file uploaded to the Chrome Web Store.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'

const version: string | undefined = process.argv[2]

if (!version) {
  throw new Error('package-extension: a version argument is required')
}

// The extension must carry its own license and the third-party notices.
for (const required of ['LICENSE', 'THIRD-PARTY-NOTICES.txt']) {
  if (!existsSync(`dist/${required}`)) {
    throw new Error(`package-extension: dist/${required} is missing. Run the production build first.`)
  }
}

const archive = `release/jwt-radar-${version}.zip`

mkdirSync('release', { recursive: true })
// zip -r adds to an existing archive, so files from an older build would stay inside. Start from an empty one.
rmSync(archive, { force: true })
execFileSync('zip', ['-qr', `../${archive}`, '.'], { cwd: 'dist', stdio: 'inherit' })
