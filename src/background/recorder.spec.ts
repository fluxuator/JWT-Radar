import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { clearAllowedCache } from './access'
import { renderTab } from './icon'
import { bearerJwt, handleCandidates, handleRequest, readerStatus, recordToken } from './recorder'

const mocks = vi.hoisted(() => ({ start: vi.fn() }))

vi.mock('./icon', () => ({
  renderTab: vi.fn(() => Promise.resolve()),
  isCopyActive: vi.fn(() => false),
  scanner: { start: mocks.start },
}))

// Synthetic JWT: header {"alg":"HS256"}, payload {"sub":"1"}. Not a real credential.
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'
const SITE = 'https://app.example.test'
const API = 'https://api.example.test'
const OTHER = 'https://other.example.test'
const TAB_ID = 7

let fake: FakeChrome

beforeEach(() => {
  fake = fakeChrome({
    grants: [`${SITE}/*`, `${API}/*`],
    tabs: [{ id: TAB_ID, url: `${SITE}/page` } as chrome.tabs.Tab],
  })
  vi.stubGlobal('chrome', fake.chrome)
  clearAllowedCache()
  vi.mocked(renderTab).mockClear()
  mocks.start.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const stored = () => fake.session[`tokens:${TAB_ID}`] as { origin: string; tokens: { token: string }[] } | undefined

const request = (overrides: Partial<chrome.webRequest.OnBeforeSendHeadersDetails> = {}) =>
  ({
    tabId: TAB_ID,
    url: `${API}/me`,
    initiator: SITE,
    type: 'xmlhttprequest',
    requestHeaders: [{ name: 'Authorization', value: `Bearer ${JWT}` }],
    ...overrides,
  }) as chrome.webRequest.OnBeforeSendHeadersDetails

describe(bearerJwt, () => {
  it('reads a JWT from an Authorization Bearer header, whatever the header case', () => {
    expect(bearerJwt([{ name: 'authorization', value: `bearer ${JWT}` }])).toBe(JWT)
  })

  it('ignores other schemes, non-JWT values and missing headers', () => {
    expect(bearerJwt([{ name: 'Authorization', value: `Basic ${JWT}` }])).toBeNull()
    expect(bearerJwt([{ name: 'Authorization', value: 'Bearer not-a-token' }])).toBeNull()
    expect(bearerJwt([{ name: 'Accept', value: 'application/json' }])).toBeNull()
    expect(bearerJwt(undefined)).toBeNull()
  })
})

describe(recordToken, () => {
  it('stores the first token of a tab, clears its reload mark and redraws the icon', async () => {
    fake.session[`reload:${TAB_ID}`] = true

    await recordToken(TAB_ID, SITE, JWT, 'header')

    expect(stored()?.tokens.map((item) => item.token)).toEqual([JWT])
    expect(fake.session[`reload:${TAB_ID}`]).toBeUndefined()
    expect(renderTab).toHaveBeenCalledWith(TAB_ID)
  })

  it('drops the cleared note when a new token arrives', async () => {
    fake.session[`cleared:${TAB_ID}`] = true

    await recordToken(TAB_ID, SITE, JWT, 'header')

    expect(fake.session[`cleared:${TAB_ID}`]).toBeUndefined()
  })

  it('starts one radar sweep for the first token only, when the animation is on', async () => {
    fake.local.animateOnDetection = true

    await recordToken(TAB_ID, SITE, JWT, 'header')
    await recordToken(TAB_ID, SITE, JWT, 'cookie')

    expect(mocks.start).toHaveBeenCalledTimes(1)
  })

  it('skips the sweep under reduced motion', async () => {
    fake.local.animateOnDetection = true
    fake.local.reducedMotion = true

    await recordToken(TAB_ID, SITE, JWT, 'header')

    expect(mocks.start).not.toHaveBeenCalled()
  })

  it('reads nothing from a paused site', async () => {
    fake.local.pausedOrigins = [`${SITE}/*`]

    await recordToken(TAB_ID, SITE, JWT, 'header')

    expect(stored()).toBeUndefined()
  })

  it('starts a new list when the tab moved to another origin', async () => {
    fake.session[`tokens:${TAB_ID}`] = { origin: OTHER, tokens: [{ token: 'old', sources: ['header'] }] }

    await recordToken(TAB_ID, SITE, JWT, 'header')

    expect(stored()?.origin).toBe(SITE)
    expect(stored()?.tokens.map((item) => item.token)).toEqual([JWT])
  })
})

describe(handleRequest, () => {
  it('records the token under the tab page when the request host, the page and the initiator are allowed', async () => {
    await handleRequest(request())

    expect(stored()?.origin).toBe(SITE)
  })

  it('drops a request to a host that is not allowed', async () => {
    await handleRequest(request({ url: `${OTHER}/me` }))

    expect(stored()).toBeUndefined()
  })

  it('drops a request sent by a frame that is not allowed', async () => {
    await handleRequest(request({ initiator: OTHER }))

    expect(stored()).toBeUndefined()
  })

  it('records a request with no tab (sent by a service worker) under the tabs of its initiator', async () => {
    await handleRequest(request({ tabId: -1 }))

    expect(stored()?.origin).toBe(SITE)
  })

  it('drops a tab-less request that has no initiator to match a page', async () => {
    await handleRequest(request({ tabId: -1, initiator: undefined }))

    expect(fake.session).toEqual({})
  })

  it('drops a request for a tab that is gone', async () => {
    await handleRequest(request({ tabId: 99 }))

    expect(fake.session).toEqual({})
  })

  it('takes the page origin from a main-frame request itself', async () => {
    fake.tabs[0].url = 'about:blank'

    await handleRequest(
      request({
        type: 'main_frame',
        url: `${SITE}/`,
        initiator: undefined,
      })
    )

    expect(stored()?.origin).toBe(SITE)
  })
})

describe(handleCandidates, () => {
  const sender = (url: string) =>
    ({
      tab: { id: TAB_ID },
      url,
    }) as chrome.runtime.MessageSender

  it('keeps only the values that are JWTs, with their storage key names', async () => {
    await handleCandidates(
      {
        type: 'candidates',
        source: 'local-storage',
        values: ['eyJnope', JWT],
        names: ['junk', 'auth'],
      },
      sender(`${SITE}/page`)
    )

    expect(stored()?.tokens).toEqual([expect.objectContaining({ token: JWT, names: ['auth'] })])
  })

  it('ignores a page that is not allowed', async () => {
    await handleCandidates(
      {
        type: 'candidates',
        source: 'cookie',
        values: [JWT],
      },
      sender(`${OTHER}/page`)
    )

    expect(stored()).toBeUndefined()
  })
})

describe(readerStatus, () => {
  const sender = (url?: string) =>
    ({
      tab: { url },
    }) as chrome.runtime.MessageSender

  it('lets the content script read an allowed page that is not paused', async () => {
    expect(await readerStatus(sender(`${SITE}/page`))).toEqual({ reading: true })
  })

  it('says no for a paused, a not allowed or an unknown page', async () => {
    expect(await readerStatus(sender(`${OTHER}/page`))).toEqual({ reading: false })
    expect(await readerStatus(sender(undefined))).toEqual({ reading: false })

    fake.local.pausedOrigins = [`${SITE}/*`]
    expect(await readerStatus(sender(`${SITE}/page`))).toEqual({ reading: false })
  })
})
