import { readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync(new URL('../public/manifest.json', import.meta.url), 'utf8')) as {
  content_security_policy?: { extension_pages?: string }
}

describe('manifest content security policy', () => {
  it('pins extension pages to scripts and objects from the extension itself', () => {
    expect(manifest.content_security_policy?.extension_pages).toBe("script-src 'self'; object-src 'self'")
  })
})
