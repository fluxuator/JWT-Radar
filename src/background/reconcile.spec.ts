import { scriptIdFor } from '../lib/permission-sync'
import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { clearTabRuntime, renderTab } from './icon'
import { markOpenTabs, pruneRanges, pruneRelated, reconcile } from './reconcile'

vi.mock('./icon', () => ({ renderTab: vi.fn(() => Promise.resolve()), clearTabRuntime: vi.fn() }))

const SITE = 'https://app.example.test/*'
const API = 'https://api.example.test'
const OPEN_TAB = 1
const OTHER_TAB = 2

let fake: FakeChrome

beforeEach(() => {
  fake = fakeChrome({
    grants: [SITE],
    tabs: [
      { id: OPEN_TAB, url: 'https://app.example.test/page' } as chrome.tabs.Tab,
      { id: OTHER_TAB, url: 'https://other.example.test/' } as chrome.tabs.Tab,
    ],
  })
  vi.stubGlobal('chrome', fake.chrome)
  vi.mocked(renderTab).mockClear()
  vi.mocked(clearTabRuntime).mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(reconcile, () => {
  it('registers one content script per grant and removes scripts of revoked grants', async () => {
    fake.spies.scripting.getRegisteredContentScripts.mockResolvedValue([
      { id: scriptIdFor('https://gone.example.test/*') } as chrome.scripting.RegisteredContentScript,
    ])

    await reconcile()

    expect(fake.spies.scripting.registerContentScripts).toHaveBeenCalledWith([
      expect.objectContaining({ matches: [SITE], js: ['page-reader.js'] }),
    ])
    expect(fake.spies.scripting.unregisterContentScripts).toHaveBeenCalled()
  })

  it('injects into open pages of a newly added grant and marks them for a reload', async () => {
    await reconcile([SITE])

    expect(fake.spies.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: OPEN_TAB },
      files: ['page-reader.js'],
    })
    expect(fake.session[`reload:${OPEN_TAB}`]).toBe(true)
    expect(fake.session[`reload:${OTHER_TAB}`]).toBeUndefined()
  })

  it('does not mark pages on a plain start, when no grant was added', async () => {
    await reconcile()

    expect(fake.session).toEqual({})
    expect(fake.spies.scripting.executeScript).not.toHaveBeenCalled()
  })

  it('drops the tokens of a tab whose site is no longer covered by any grant', async () => {
    fake.session[`tokens:${OTHER_TAB}`] = { origin: 'https://other.example.test', tokens: [] }

    await reconcile()

    expect(fake.session[`tokens:${OTHER_TAB}`]).toBeUndefined()
    expect(clearTabRuntime).toHaveBeenCalledWith(OTHER_TAB)
    expect(renderTab).toHaveBeenCalledTimes(2)
  })

  it('keeps a pause only while a grant still covers it', async () => {
    fake.local.pausedOrigins = [SITE, 'https://gone.example.test/*']

    await reconcile()

    expect(fake.local.pausedOrigins).toEqual([SITE])
  })
})

describe(pruneRelated, () => {
  it('keeps granted hosts of granted sites only', () => {
    const relatedOrigins = {
      [SITE]: [API, 'https://revoked.example.test'],
      'https://gone.example.test/*': [API],
    }

    expect(pruneRelated({ relatedOrigins }, [SITE, `${API}/*`])).toEqual({ [SITE]: [API] })
  })

  it('drops a site whose hosts are all gone', () => {
    expect(
      pruneRelated(
        {
          relatedOrigins: { [SITE]: [API] },
        },
        [SITE]
      )
    ).toEqual({})
  })
})

describe(markOpenTabs, () => {
  it('marks and redraws only the open tabs inside the given sites', async () => {
    await markOpenTabs([SITE])

    expect(fake.session).toEqual({ [`reload:${OPEN_TAB}`]: true })
    expect(vi.mocked(renderTab).mock.calls).toEqual([[OPEN_TAB]])
  })
})

describe(pruneRanges, () => {
  const range = {
    origin: 'http://localhost',
    start: 8000,
    end: 8001,
  }

  it('keeps a range while at least one of its ports is still granted', () => {
    const grants = [SITE, 'http://localhost:8000/*']

    expect(pruneRanges({ [SITE]: [range] }, grants)).toEqual({ [SITE]: [range] })
  })

  it('drops a range whose site is no longer granted', () => {
    expect(pruneRanges({ [SITE]: [range] }, ['http://localhost:8000/*'])).toEqual({})
  })

  it('drops a range whose ports are all gone from Chrome', () => {
    expect(pruneRanges({ [SITE]: [range] }, [SITE])).toEqual({})
  })
})
