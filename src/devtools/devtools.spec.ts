import { fakeChrome } from '../testing/fake-chrome'

describe('devtools entry', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('adds the JWT Radar panel to DevTools', async () => {
    const fake = fakeChrome()

    vi.stubGlobal('chrome', fake.chrome)
    await import('./devtools')

    expect(fake.spies.devtools.panels.create).toHaveBeenCalledWith(
      'JWT Radar',
      'icons/light/logo-32.png',
      'panel/panel.html'
    )
  })
})
