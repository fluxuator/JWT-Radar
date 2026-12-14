// Uploads a release ZIP to the Chrome Web Store (API v2) and, when asked, submits it for review.
// Called by the manual store-publish workflow. Credentials come from the environment and are never printed.
import { readFileSync } from 'node:fs'

const [zipPath, publishArg] = process.argv.slice(2)

if (!zipPath) {
  throw new Error('store-publish: the ZIP path argument is required')
}

const publish = publishArg === 'true'
const API = 'https://chromewebstore.googleapis.com'

function requiredEnv(name: string): string {
  const value = process.env[name]

  if (!value) {
    throw new Error(`store-publish: ${name} is not set`)
  }

  return value
}

async function accessToken(): Promise<string> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: requiredEnv('CWS_CLIENT_ID'),
      client_secret: requiredEnv('CWS_CLIENT_SECRET'),
      refresh_token: requiredEnv('CWS_REFRESH_TOKEN'),
      grant_type: 'refresh_token',
    }),
  })
  const body = (await response.json()) as { access_token?: string; error?: string }

  if (!response.ok || !body.access_token) {
    throw new Error(`store-publish: token request failed (HTTP ${response.status}, ${body.error ?? 'no token'})`)
  }

  return body.access_token
}

async function upload(token: string, itemName: string): Promise<void> {
  // Simple media upload: the raw ZIP is the request body, the item is named by publisher and item id.
  const response = await fetch(`${API}/upload/v2/${itemName}:upload`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/zip' },
    body: new Blob([readFileSync(zipPath)]),
  })
  const body = (await response.json()) as { uploadState?: string; crxVersion?: string }

  if (!response.ok || body.uploadState !== 'SUCCEEDED') {
    throw new Error(`store-publish: upload failed (HTTP ${response.status}, state ${body.uploadState ?? 'none'})`)
  }

  process.stdout.write(`store-publish: uploaded, store reports version ${body.crxVersion ?? 'unknown'}\n`)
}

async function submit(token: string, itemName: string): Promise<void> {
  const response = await fetch(`${API}/v2/${itemName}:publish`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ publishType: 'DEFAULT_PUBLISH' }),
  })
  const body = (await response.json()) as { state?: string; warningInfo?: { warnings?: unknown[] } }

  if (!response.ok) {
    throw new Error(`store-publish: publish refused (HTTP ${response.status}, state ${body.state ?? 'none'})`)
  }

  const warnings = body.warningInfo?.warnings?.length ?? 0

  process.stdout.write(`store-publish: submitted, state ${body.state ?? 'unknown'}, ${warnings} warning(s)\n`)
}

const itemName = `publishers/${requiredEnv('CWS_PUBLISHER_ID')}/items/${requiredEnv('CWS_EXTENSION_ID')}`
const token = await accessToken()

await upload(token, itemName)

if (publish) {
  await submit(token, itemName)
} else {
  process.stdout.write('store-publish: uploaded only, not submitted for review\n')
}
