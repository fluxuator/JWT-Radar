import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { clearTabRuntime, renderTab } from './icon'
import { clearEverything, listTokens, removeToken, renderAll } from './tab-tokens'

vi.mock('./icon', () => ({ renderTab: vi.fn(() => Promise.resolve()), clearTabRuntime: vi.fn() }))

// Synthetic JWT, not a real credential.
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'
const SITE = 'https://app.example.test'
const TAB_ID = 3
const NOW = Date.now()

let fake: FakeChrome

beforeEach(() => {
  fake = fakeChrome({
    grants: [`${SITE}/*`],
    tabs: [{ id: TAB_ID, url: `${SITE}/page` } as chrome.tabs.Tab, { url: 'about:blank' } as chrome.tabs.Tab],
    session: {
      [`tokens:${TAB_ID}`]: {
        origin: SITE,
        tokens: [
          {
            token: JWT,
            sources: ['header'],
            firstSeen: NOW,
            lastSeen: NOW,
          },
        ],
      },
    },
  })
  vi.stubGlobal('chrome', fake.chrome)
  vi.mocked(renderTab).mockClear()
  vi.mocked(clearTabRuntime).mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(listTokens, () => {
  it('monitors a site whose grant names its default port', async () => {
    fake.grants.splice(0, fake.grants.length, `${SITE}:443/*`)

    expect(await listTokens(TAB_ID)).toMatchObject({ authorized: true })
  })

  it('does not show a host with an underscore as paused because another site is paused', async () => {
    fake.local.pausedOrigins = ['https://other.test']
    fake.tabs[0].url = 'https://my_api.example.test/page'

    expect(await listTokens(TAB_ID)).toMatchObject({ paused: false })
  })

  it('lists the tokens of a monitored tab, with names filled in', async () => {
    const data = await listTokens(TAB_ID)

    expect(data).toMatchObject({
      authorized: true,
      paused: false,
      origin: SITE,
      needsReload: false,
    })
    expect(data.tokens).toEqual([expect.objectContaining({ token: JWT, names: [] })])
  })

  it('reports the reload mark', async () => {
    fake.session[`reload:${TAB_ID}`] = true

    expect((await listTokens(TAB_ID)).needsReload).toBe(true)
  })

  it('keeps the tokens of a paused site in the list, and says it is paused and allowed', async () => {
    fake.local.pausedOrigins = [`${SITE}/*`]

    const data = await listTokens(TAB_ID)

    expect(data).toMatchObject({
      authorized: true,
      paused: true,
      origin: SITE,
    })
    expect(data.tokens).toEqual([expect.objectContaining({ token: JWT })])
  })

  it('applies the retention to the tokens of a paused site, as it does when monitoring runs', async () => {
    fake.local.pausedOrigins = [`${SITE}/*`]
    fake.local.tokenRetentionMs = 60_000
    fake.session[`tokens:${TAB_ID}`] = {
      origin: SITE,
      tokens: [
        {
          token: JWT,
          sources: ['header'],
          firstSeen: NOW - 120_000,
          lastSeen: NOW - 120_000,
        },
      ],
    }

    expect(await listTokens(TAB_ID)).toMatchObject({ paused: true, tokens: [] })
  })

  it('lists no token of another site on a paused tab', async () => {
    fake.local.pausedOrigins = [`${SITE}/*`]
    fake.session[`tokens:${TAB_ID}`] = {
      origin: 'https://other.example.test',
      tokens: [
        {
          token: JWT,
          sources: ['header'],
          firstSeen: NOW,
          lastSeen: NOW,
        },
      ],
    }

    expect(await listTokens(TAB_ID)).toMatchObject({ paused: true, tokens: [] })
  })

  it('lists nothing once the site is no longer allowed', async () => {
    fake.grants.length = 0

    expect(await listTokens(TAB_ID)).toMatchObject({ authorized: false, tokens: [] })
  })

  it('does not show tokens recorded for another origin of the same tab', async () => {
    fake.tabs[0].url = 'https://elsewhere.example.test/'
    fake.grants.push('https://elsewhere.example.test/*')

    expect((await listTokens(TAB_ID)).tokens).toEqual([])
  })

  it('answers for a tab that no longer exists', async () => {
    expect(await listTokens(404)).toEqual({
      authorized: false,
      paused: false,
      origin: null,
      unsupported: true,
      needsReload: false,
      cleared: false,
      tokens: [],
    })
  })
})

describe(clearEverything, () => {
  it('notes the tab that held tokens, and the note shows until a token arrives', async () => {
    await clearEverything()

    expect(fake.session[`cleared:${TAB_ID}`]).toBe(true)
    expect(await listTokens(TAB_ID)).toMatchObject({ cleared: true, tokens: [] })
  })

  it('removes every tab list and redraws each tab that has an id', async () => {
    await clearEverything()

    expect(fake.session[`tokens:${TAB_ID}`]).toBeUndefined()
    expect(clearTabRuntime).toHaveBeenCalledWith(TAB_ID)
    expect(renderTab).toHaveBeenCalledTimes(1)
  })
})

describe(renderAll, () => {
  it('redraws every tab with an id', async () => {
    await renderAll()

    expect(vi.mocked(renderTab).mock.calls).toEqual([[TAB_ID]])
  })
})

describe(removeToken, () => {
  it('removes that token from the tab and keeps the others', async () => {
    const OTHER = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIyIn0.c2lnbmF0dXJlMg'

    fake.session[`tokens:${TAB_ID}`] = {
      origin: SITE,
      tokens: [
        {
          token: JWT,
          sources: ['header'],
          firstSeen: NOW,
          lastSeen: NOW,
        },
        {
          token: OTHER,
          sources: ['header'],
          firstSeen: NOW,
          lastSeen: NOW,
        },
      ],
    }

    await removeToken(TAB_ID, JWT)

    expect((await listTokens(TAB_ID)).tokens.map((record) => record.token)).toEqual([OTHER])
    expect(renderTab).toHaveBeenCalledWith(TAB_ID)
  })

  it('keeps the site allowed and monitored after its last token is removed', async () => {
    await removeToken(TAB_ID, JWT)

    expect(await listTokens(TAB_ID)).toMatchObject({
      authorized: true,
      paused: false,
      origin: SITE,
      tokens: [],
    })
  })

  it('does nothing for a token the tab does not hold, but still redraws the tab', async () => {
    await removeToken(TAB_ID, 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIzIn0.c2lnbmF0dXJlMw')

    expect((await listTokens(TAB_ID)).tokens).toHaveLength(1)
    expect(renderTab).toHaveBeenCalledWith(TAB_ID)
  })
})
