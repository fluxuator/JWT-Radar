// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/preact'

import { fakeChrome } from '../testing/fake-chrome'

vi.mock('./panel-app', () => ({
  PanelApp: ({ version }: { version: string }) => <p>{`PanelApp ${version}`}</p>,
}))

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('panel entry', () => {
  it('renders the page into #app with the installed version', async () => {
    vi.stubGlobal('chrome', fakeChrome({ tabs: [{ id: 7 } as chrome.tabs.Tab] }).chrome)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
    document.body.innerHTML = '<div id="app"></div>'

    await import('./panel')

    expect(await screen.findByText('PanelApp 0.0.0')).toBeTruthy()
  })

  it('renders nothing on a page without #app', async () => {
    vi.stubGlobal('chrome', fakeChrome({ tabs: [{ id: 7 } as chrome.tabs.Tab] }).chrome)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))

    await import('./panel')

    expect(screen.queryByText('PanelApp 0.0.0')).toBeNull()
  })
})
