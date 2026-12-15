const { startPageReader } = vi.hoisted(() => ({ startPageReader: vi.fn() }))

vi.mock('./page-reader', () => ({ startPageReader }))

describe('content script entry', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, '__jwtRadarContentLoaded')
  })

  it('starts the page reader once, even when the script is injected again', async () => {
    await import('.')
    vi.resetModules()
    await import('.')

    expect(startPageReader).toHaveBeenCalledTimes(1)
  })
})
