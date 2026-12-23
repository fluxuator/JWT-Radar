import { manifest } from './manifest.ts'

describe('manifest content security policy', () => {
  it('pins extension pages to scripts and objects from the extension itself', () => {
    expect(manifest.content_security_policy).toEqual({ extension_pages: "script-src 'self'; object-src 'self'" })
  })
})
