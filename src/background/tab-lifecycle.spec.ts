import { FakeChrome, fakeChrome } from '../testing/fake-chrome'

import { clearTabRuntime, renderTab } from './icon'
import { handleTabRemoved, handleTabUpdated } from './tab-lifecycle'

const mocks = vi.hoisted(() => ({ cancel: vi.fn() }))

vi.mock('./icon', () => ({
  renderTab: vi.fn(() => Promise.resolve()),
  clearTabRuntime: vi.fn(),
  scanner: { cancel: mocks.cancel },
}))

const SITE = 'https://app.example.test'
const TAB_ID = 5

let fake: FakeChrome

beforeEach(() => {
  fake = fakeChrome({
    session: {
      [`tokens:${TAB_ID}`]: {
        origin: SITE,
        tokens: [],
      },
      [`reload:${TAB_ID}`]: true,
    },
  })
  vi.stubGlobal('chrome', fake.chrome)
  vi.mocked(renderTab).mockClear()
  vi.mocked(clearTabRuntime).mockClear()
  mocks.cancel.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(handleTabUpdated, () => {
  it('ignores updates that are neither a navigation nor a loading change', async () => {
    await handleTabUpdated(TAB_ID, {}, { url: `${SITE}/` })

    expect(renderTab).not.toHaveBeenCalled()
  })

  it('keeps the tokens on the same origin, drops the reload mark when loading starts, and redraws', async () => {
    await handleTabUpdated(TAB_ID, { status: 'loading' }, { url: `${SITE}/next` })

    expect(fake.session[`tokens:${TAB_ID}`]).toBeDefined()
    expect(fake.session[`reload:${TAB_ID}`]).toBeUndefined()
    expect(renderTab).toHaveBeenCalledWith(TAB_ID)
  })

  it('clears the tokens and stops the sweep when the tab moves to another origin', async () => {
    await handleTabUpdated(TAB_ID, { url: 'https://other.example.test/' }, { url: 'https://other.example.test/' })

    expect(mocks.cancel).toHaveBeenCalledWith(TAB_ID)
    expect(fake.session[`tokens:${TAB_ID}`]).toBeUndefined()
    expect(clearTabRuntime).toHaveBeenCalledWith(TAB_ID)
  })

  it('treats a hidden URL as another origin, so tokens are cleared', async () => {
    await handleTabUpdated(TAB_ID, { status: 'complete' }, {})

    expect(fake.session[`tokens:${TAB_ID}`]).toBeUndefined()
  })
})

describe(handleTabRemoved, () => {
  it('drops the cleared note with the tab', async () => {
    fake.session[`cleared:${TAB_ID}`] = true

    await handleTabRemoved(TAB_ID)

    expect(fake.session[`cleared:${TAB_ID}`]).toBeUndefined()
  })

  it('drops the tab tokens, its reload mark and its runtime state', async () => {
    await handleTabRemoved(TAB_ID)

    expect(fake.session).toEqual({})
    expect(clearTabRuntime).toHaveBeenCalledWith(TAB_ID)
  })
})
