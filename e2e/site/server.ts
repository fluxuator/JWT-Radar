import { createServer } from 'node:http'

import { siteTokens } from './jwt.ts'

/**
 * The test site: one small page that keeps synthetic JWTs where real sites keep them (a request header, localStorage,
 * sessionStorage, a cookie), two of them already expired. The same server answers on two origins (localhost and
 * 127.0.0.1) so a test can tell an allowed site from one the extension has no access to.
 *
 * Run it by hand with `pnpm e2e:site`.
 */

type SiteTokens = ReturnType<typeof siteTokens>

export interface TestSite {
  server: ReturnType<typeof createServer>
  tokens: SiteTokens
  port: number
  close: () => Promise<void>
}

function page(tokens: SiteTokens, title: string): string {
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>${title}</title></head>
  <body>
    <h1>${title}</h1>
    <p>Synthetic tokens for JWT Radar end-to-end tests.</p>
    <script>
      localStorage.setItem('access_token', ${JSON.stringify(tokens.local)})
      localStorage.setItem('old_refresh', ${JSON.stringify(tokens.localExpired)})
      sessionStorage.setItem('session_jwt', ${JSON.stringify(tokens.session)})
      document.cookie = 'sid=' + ${JSON.stringify(tokens.cookieExpired)} + '; path=/; SameSite=Lax'
      fetch('/api/me', { headers: { Authorization: 'Bearer ' + ${JSON.stringify(tokens.header)} } })
    </script>
  </body>
</html>`
}

export async function startTestSite(port = 0, host = '127.0.0.1', nowSeconds?: number): Promise<TestSite> {
  const tokens = siteTokens(nowSeconds)
  const server = createServer((request, response) => {
    if (request.url?.startsWith('/api/')) {
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end('{"ok":true}')

      return
    }

    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(page(tokens, 'JWT Radar test site'))
  })

  await new Promise<void>((resolve) => {
    server.listen(port, host, resolve)
  })

  return {
    server,
    tokens,
    port: (server.address() as { port: number }).port,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      }),
  }
}

if (import.meta.main) {
  const site = await startTestSite(4300, 'localhost')

  process.stdout.write(`JWT Radar test site on http://localhost:${site.port}\n`)
}
