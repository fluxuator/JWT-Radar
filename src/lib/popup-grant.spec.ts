import { Temporal } from 'temporal-polyfill'

import { markPopupGrant, POPUP_GRANT_KEY, POPUP_GRANT_TTL_MS, takePopupGrant } from './popup-grant'

let session: Record<string, unknown>

beforeEach(() => {
  session = {}
  vi.stubGlobal('chrome', {
    storage: {
      session: {
        get: vi.fn((key: string) => Promise.resolve(key in session ? { [key]: session[key] } : {})),
        set: vi.fn((items: Record<string, unknown>) => Promise.resolve(void Object.assign(session, items))),
        remove: vi.fn((key: string) => Promise.resolve(void delete session[key])),
      },
    },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('popup grant mark', () => {
  it('is found right after the popup asked for a grant, and used up by the first read', async () => {
    await markPopupGrant()

    expect(await takePopupGrant()).toBe(true)
    expect(await takePopupGrant()).toBe(false)
  })

  it('is absent when no popup asked, for example for a site allowed in chrome://extensions', async () => {
    expect(await takePopupGrant()).toBe(false)
  })

  it('expires, so a refused prompt does not claim a grant made much later', async () => {
    session[POPUP_GRANT_KEY] = Temporal.Now.instant().epochMilliseconds - POPUP_GRANT_TTL_MS - 1

    expect(await takePopupGrant()).toBe(false)
    expect(session).not.toHaveProperty(POPUP_GRANT_KEY)
  })
})
