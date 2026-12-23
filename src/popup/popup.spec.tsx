// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/preact'

import { fakeChrome } from '../testing/fake-chrome'

vi.mock('./app', () => ({
  App: ({ version }: { version: string }) => <p>{`App ${version}`}</p>,
}))

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('popup entry', () => {
  it('renders the page into #app with the installed version', async () => {
    vi.stubGlobal('chrome', fakeChrome({ tabs: [{ id: 7 } as chrome.tabs.Tab] }).chrome)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
    document.body.innerHTML = '<div id="app"></div>'

    await import('./popup')

    expect(await screen.findByText('App 0.0.0')).toBeTruthy()
  })

  it('renders nothing on a page without #app', async () => {
    vi.stubGlobal('chrome', fakeChrome({ tabs: [{ id: 7 } as chrome.tabs.Tab] }).chrome)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))

    await import('./popup')

    expect(screen.queryByText('App 0.0.0')).toBeNull()
  })
})
