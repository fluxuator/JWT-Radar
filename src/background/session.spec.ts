import {
  clearAllTabs,
  clearNeedsReload,
  clearReloadMarkOnLoad,
  getTab,
  markNeedsReload,
  needsReload,
  removeTab,
  serialize,
  setTab,
} from './session'

let session: Record<string, unknown>
let sessionRemove: ReturnType<typeof vi.fn>

beforeEach(() => {
  session = {}
  vi.stubGlobal('chrome', {
    storage: {
      session: {
        get: vi.fn((key: string | null) => {
          if (key === null) {
            return Promise.resolve({ ...session })
          }

          return Promise.resolve(key in session ? { [key]: session[key] } : {})
        }),
        set: vi.fn((items: Record<string, unknown>) => Promise.resolve(void Object.assign(session, items))),
        remove: (sessionRemove = vi.fn((keys: string | string[]) => {
          for (const key of Array.isArray(keys) ? keys : [keys]) {
            delete session[key]
          }

          return Promise.resolve()
        })),
      },
    },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe(getTab, () => {
  it('returns the state stored for the tab', async () => {
    const state = { origin: 'https://app.example.com', tokens: [] }

    await setTab(7, state)
    expect(await getTab(7)).toEqual(state)
  })

  it('returns undefined for a tab with no state', async () => {
    expect(await getTab(8)).toBeUndefined()
  })
})

describe(removeTab, () => {
  it('removes only the given tab', async () => {
    await setTab(1, { origin: 'https://a.example.com', tokens: [] })
    await setTab(2, { origin: 'https://b.example.com', tokens: [] })

    await removeTab(1)
    expect(await getTab(1)).toBeUndefined()
    expect(await getTab(2)).toBeDefined()
  })
})

describe(clearAllTabs, () => {
  it('removes every tab entry and leaves other session keys alone', async () => {
    await setTab(1, { origin: 'https://a.example.com', tokens: [] })
    await setTab(2, { origin: 'https://b.example.com', tokens: [] })
    session['clipboard:pending'] = {
      fingerprint: 'abc',
      deadlineMs: null,
      tabId: 1,
    }

    await clearAllTabs()

    expect(Object.keys(session)).toEqual(['clipboard:pending'])
  })

  it('does nothing when there are no tab entries', async () => {
    await clearAllTabs()

    expect(sessionRemove).not.toHaveBeenCalled()
  })
})

describe(serialize, () => {
  it('runs writes one after another, so a later write never overlaps an earlier one', async () => {
    const order: string[] = []
    const slow = serialize(async () => {
      order.push('first start')
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10)
      })
      order.push('first end')
    })
    const fast = serialize(() => {
      order.push('second start')

      return Promise.resolve()
    })

    await Promise.all([slow, fast])
    expect(order).toEqual(['first start', 'first end', 'second start'])
  })

  it('keeps running later tasks after an earlier one fails', async () => {
    const failed = serialize(() => Promise.reject(new Error('write failed')))
    const next = serialize(() => Promise.resolve('next'))

    await expect(failed).rejects.toThrow('write failed')
    await expect(next).resolves.toBe('next')
  })
})

describe(markNeedsReload, () => {
  it('marks one tab until the mark is cleared', async () => {
    await markNeedsReload(7)

    expect(await needsReload(7)).toBe(true)
    expect(await needsReload(8)).toBe(false)

    await clearNeedsReload(7)
    expect(await needsReload(7)).toBe(false)
  })
})

describe(clearReloadMarkOnLoad, () => {
  it('drops the mark when the tab starts loading and keeps it for other statuses', async () => {
    await markNeedsReload(7)
    await clearReloadMarkOnLoad(7, 'complete')
    await clearReloadMarkOnLoad(7, undefined)
    expect(await needsReload(7)).toBe(true)

    await clearReloadMarkOnLoad(7, 'loading')
    expect(await needsReload(7)).toBe(false)
  })
})
