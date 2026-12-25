import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BrowserContext, Page } from 'playwright/test'

import { RAW_DIR } from './coverage-paths.ts'
import { DIST } from './extension.ts'

/**
 * Code coverage of the extension while the end-to-end tests run, switched on by E2E_COVERAGE=1 (the build must be made
 * with the same variable, which adds source maps). Chromium reports which functions and branches ran:
 * - pages (popup, Settings, the test site with the content script) through Playwright's page coverage;
 * - the service worker through the DevTools protocol, started before the worker's first line runs.
 * Raw results go to coverage/e2e-raw/. `pnpm e2e:coverage` turns them into an lcov report.
 */

export const COVERAGE_ON = process.env.E2E_COVERAGE === '1'

interface RawEntry {
  url: string
  scriptId?: string
  source?: string
  functions: unknown[]
  sourceMap?: unknown
}

let counter = 0

/** Adds the source and the source map from dist/, so the report can map back to src/. */
function withSource(entry: RawEntry): RawEntry | undefined {
  const match = /^chrome-extension:\/\/[^/]+\/(.+)$/.exec(entry.url)

  if (!match) {
    return undefined
  }

  const file = join(DIST, match[1])

  if (!existsSync(file)) {
    return undefined
  }

  const mapFile = `${file}.map`

  return {
    ...entry,
    source: entry.source ?? readFileSync(file, 'utf8'),
    sourceMap: existsSync(mapFile) ? JSON.parse(readFileSync(mapFile, 'utf8')) : undefined,
  }
}

function save(entries: RawEntry[]): void {
  // Files without a source map (the bundler's own helpers) cannot be mapped to src/, so they are left out.
  const kept = entries.map(withSource).filter((entry): entry is RawEntry => entry?.sourceMap !== undefined)

  if (kept.length === 0) {
    return
  }

  mkdirSync(RAW_DIR, { recursive: true })
  writeFileSync(join(RAW_DIR, `${process.pid}-${Date.now()}-${counter++}.json`), JSON.stringify(kept))
}

/** Records the coverage of every page of the context, up to the moment it closes or the context ends. */
export function coverPages(context: BrowserContext): () => Promise<void> {
  const open = new Set<Page>()

  const track = async (page: Page): Promise<void> => {
    await page.coverage.startJSCoverage({ resetOnNavigation: false }).catch(() => undefined)
    open.add(page)

    const close = page.close.bind(page)

    page.close = async (options) => {
      await flush(page)

      return close(options)
    }
  }

  const flush = async (page: Page): Promise<void> => {
    if (!open.delete(page)) {
      return
    }

    const entries = await page.coverage.stopJSCoverage().catch(() => [])

    save(entries as RawEntry[])
  }

  context.on('page', (page) => void track(page))
  context.pages().forEach((page) => void track(page))

  return async () => {
    await Promise.all([...open].map(flush))
  }
}

type Send = (method: string, params?: object, sessionId?: string) => Promise<Record<string, unknown>>

/**
 * Records the coverage of the extension's service worker through the DevTools protocol. The worker is already
 * running when the browser is reachable, so what ran during its first start is not seen. That startup code is covered
 * by the unit tests, and Codecov merges the two reports. A worker that Chrome stops while idle and starts again in the
 * middle of a test is not followed.
 */
export async function coverServiceWorker(profile: string): Promise<() => Promise<void>> {
  const [port, path] = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').trim().split('\n')
  const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`)

  await new Promise<void>((resolve, reject) => {
    socket.addEventListener('open', () => resolve())
    socket.addEventListener('error', () => reject(new Error('Cannot connect to Chromium DevTools')))
  })

  let nextId = 0
  let started: () => void = () => undefined
  const ready = new Promise<void>((resolve) => {
    started = resolve
  })
  let pending: { id: number; resolve: (result: Record<string, unknown>) => void }[] = []
  const workers = new Set<string>()
  const results: RawEntry[] = []

  const send: Send = (method, params = {}, sessionId) =>
    new Promise((resolve) => {
      const id = ++nextId

      pending.push({ id, resolve })
      socket.send(
        JSON.stringify({
          id,
          method,
          params,
          sessionId,
        })
      )
    })

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data)) as {
      id?: number
      result?: Record<string, unknown>
      method?: string
      params?: {
        sessionId: string
        targetInfo: { type: string; url: string }
        waitingForDebugger: boolean
      }
    }

    if (typeof message.id === 'number') {
      const answered = message.id
      const call = pending.find((entry) => entry.id === answered)

      if (call) {
        pending = pending.filter((entry) => entry !== call)
        call.resolve(message.result ?? {})
      }
    } else if (message.method === 'Target.attachedToTarget' && message.params) {
      const { sessionId, targetInfo, waitingForDebugger } = message.params

      if (targetInfo.type === 'service_worker' && targetInfo.url.startsWith('chrome-extension://')) {
        void (async () => {
          workers.add(sessionId)
          await send('Profiler.enable', {}, sessionId)
          await send('Profiler.startPreciseCoverage', { callCount: true, detailed: true }, sessionId)

          if (waitingForDebugger) {
            await send('Runtime.runIfWaitingForDebugger', {}, sessionId)
          }

          started()
        })()
      }
    }
  })

  await send('Target.setAutoAttach', {
    autoAttach: true,
    waitForDebuggerOnStart: false,
    flatten: true,
  })
  await ready

  return async () => {
    for (const sessionId of workers) {
      const taken = await send('Profiler.takePreciseCoverage', {}, sessionId)

      results.push(...((taken.result as RawEntry[] | undefined) ?? []))
    }

    save(results)
    socket.close()
  }
}
