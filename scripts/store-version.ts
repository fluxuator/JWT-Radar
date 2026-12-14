// Reads the version shown to visitors of the public Chrome Web Store listing.
const url = 'https://chromewebstore.google.com/detail/jwt-radar/nkebohofkgdaknjhkodhepccomfbhima?hl=en'
const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })

if (!response.ok) {
  throw new Error(`Chrome Web Store listing returned HTTP ${response.status}`)
}

const listing = await response.text()
const versions = [...listing.matchAll(/<div\b[^>]*>\s*Version\s*<\/div>\s*<div\b[^>]*>\s*(\d+\.\d+\.\d+)\s*<\/div>/g)]
const version = versions[0]?.[1]

if (versions.length !== 1 || !version) {
  throw new Error('Could not identify a single version in the Chrome Web Store listing')
}

process.stdout.write(`${version}\n`)
