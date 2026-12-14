import { copyTextToTab } from './copy'

type Executor = (...args: unknown[]) => Promise<unknown>

function stubScripting(executeScript: Executor): void {
  vi.stubGlobal('chrome', { scripting: { executeScript } })
}

describe('copyTextToTab', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports success only when the page confirms the write', async () => {
    stubScripting(() => Promise.resolve([{ result: true }]))
    expect(await copyTextToTab(3, 'token')).toBe(true)
  })

  it('reports failure when the page could not write', async () => {
    stubScripting(() => Promise.resolve([{ result: false }]))
    expect(await copyTextToTab(3, 'token')).toBe(false)
  })

  it('reports failure when injection throws, for example without activeTab', async () => {
    stubScripting(() => Promise.reject(new Error('Cannot access contents of the page')))
    expect(await copyTextToTab(3, 'token')).toBe(false)
  })

  it('reports failure when no result comes back', async () => {
    stubScripting(() => Promise.resolve([]))
    expect(await copyTextToTab(3, 'token')).toBe(false)
  })

  it('injects only into the requested tab and passes the text as an argument', async () => {
    const executeScript = vi.fn<Executor>(() => Promise.resolve([{ result: true }]))

    stubScripting(executeScript)
    await copyTextToTab(9, 'abc.def.ghi')
    expect(executeScript).toHaveBeenCalledWith(expect.objectContaining({ target: { tabId: 9 }, args: ['abc.def.ghi'] }))
  })
})
