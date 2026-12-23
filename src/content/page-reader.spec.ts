// @vitest-environment jsdom
import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { startPageReader } from './page-reader'

// Synthetic JWTs, not real credentials.
const LOCAL_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJsb2NhbCJ9.c2ln'
const SESSION_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJzZXNzaW9uIn0.c2ln'
const COOKIE_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJjb29raWUifQ.c2ln'

let fake: FakeChrome
let reading: boolean
let stop: (() => void) | undefined

const candidateMessages = () =>
  fake.spies.runtime.sendMessage.mock.calls
    .map(
      ([message]) =>
        message as {
          type: string
          source?: string
          values?: string[]
          names?: string[]
        }
    )
    .filter((message) => message.type === 'candidates')

const setVisibility = (state: DocumentVisibilityState) =>
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'performance'] })
  reading = true
  fake = fakeChrome()
  fake.spies.runtime.sendMessage.mockImplementation((message) =>
    Promise.resolve((message as { type: string }).type === 'reader-status' ? { reading } : undefined)
  )
  vi.stubGlobal('chrome', fake.chrome)
  setVisibility('visible')
  localStorage.clear()
  sessionStorage.clear()
  document.cookie = `auth=${encodeURIComponent(COOKIE_JWT)}`
})

afterEach(() => {
  stop?.()
  stop = undefined
  document.cookie = 'auth=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe(startPageReader, () => {
  it('sends JWT-like values from local storage, session storage and cookies with their names', async () => {
    localStorage.setItem('token', LOCAL_JWT)
    localStorage.setItem('theme', 'dark')
    sessionStorage.setItem('id_token', SESSION_JWT)

    stop = startPageReader()
    await vi.advanceTimersByTimeAsync(0)

    expect(candidateMessages()).toEqual([
      {
        type: 'candidates',
        source: 'local-storage',
        values: [LOCAL_JWT],
        names: ['token'],
      },
      {
        type: 'candidates',
        source: 'session-storage',
        values: [SESSION_JWT],
        names: ['id_token'],
      },
      {
        type: 'candidates',
        source: 'cookie',
        values: [COOKIE_JWT],
        names: ['auth'],
      },
    ])
  })

  it('reads nothing when the background does not allow the page', async () => {
    reading = false
    localStorage.setItem('token', LOCAL_JWT)

    stop = startPageReader()
    await vi.advanceTimersByTimeAsync(10_000)

    expect(candidateMessages()).toEqual([])
  })

  it('reads nothing when the background does not answer', async () => {
    fake.spies.runtime.sendMessage.mockRejectedValue(new Error('Extension context invalidated.'))
    localStorage.setItem('token', LOCAL_JWT)

    stop = startPageReader()
    await vi.advanceTimersByTimeAsync(10_000)

    expect(candidateMessages()).toEqual([])
  })

  it('does not send an unchanged value again until the resend interval passes', async () => {
    stop = startPageReader()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(9000)

    expect(candidateMessages()).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(30_000)

    expect(candidateMessages()).toHaveLength(2)
  })

  it('sends a new value on the next scan', async () => {
    stop = startPageReader()
    await vi.advanceTimersByTimeAsync(0)
    localStorage.setItem('token', LOCAL_JWT)
    await vi.advanceTimersByTimeAsync(3000)

    expect(candidateMessages().map((message) => message.source)).toEqual(['cookie', 'local-storage'])
  })

  it('does not scan a hidden page and asks again when it becomes visible', async () => {
    setVisibility('hidden')
    stop = startPageReader()
    await vi.advanceTimersByTimeAsync(6000)

    expect(candidateMessages()).toEqual([])

    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)

    expect(candidateMessages()).toHaveLength(1)
  })

  it('stops reading when monitoring is paused', async () => {
    stop = startPageReader()
    await vi.advanceTimersByTimeAsync(0)
    reading = false
    await fake.chrome.storage.local.set({ pausedOrigins: ['https://app.example.test'] })
    await vi.advanceTimersByTimeAsync(0)
    localStorage.setItem('token', LOCAL_JWT)
    await vi.advanceTimersByTimeAsync(6000)

    expect(candidateMessages()).toHaveLength(1)
  })

  it('keeps a cookie value that is not valid percent-encoding as it is', async () => {
    document.cookie = `auth=${COOKIE_JWT}%E0`

    stop = startPageReader()
    await vi.advanceTimersByTimeAsync(0)

    expect(candidateMessages()[0].values).toEqual([`${COOKIE_JWT}%E0`])
  })
})
