// @vitest-environment jsdom
import { evaluatePattern, freshPatterns } from '@fluxuator/plugwright/lib'
import { render, screen, waitFor } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { getPrefs, Prefs, setPrefs } from '../lib/prefs'

import { AddSite } from './add-site'
import { RelatedPanel } from './related-panel'
import { WebsitesCard } from './websites-card'

vi.mock('../lib/prefs', () => ({
  getPrefs: vi.fn(() => Promise.resolve({ relatedOrigins: {} })),
  setPrefs: vi.fn(() => Promise.resolve()),
}))

const FIELD = 'Website or match pattern'
const SITE = 'https://app.staging.example.test/*'
const HOST_FIELD = `Related host for ${SITE}`
const HOST = 'api.staging.example.test'
const HOST_ORIGIN = `https://${HOST}`

const NOTICE = 'Website added. Reload its open tabs to start scanning.'

let granted: boolean

beforeEach(() => {
  granted = true
  window.history.replaceState(null, '', '/')
  vi.stubGlobal('chrome', {
    permissions: { request: vi.fn(() => Promise.resolve(granted)) },
  })
})

/** Prefs for one site's related hosts. The fields not under test are left empty. */
function panelPrefs(related: string[] = []): Prefs {
  return {
    relatedOrigins: { [SITE]: related },
    relatedRanges: {},
  } as unknown as Prefs
}

afterEach(() => {
  vi.unstubAllGlobals()
})

function setup() {
  render(<AddSite grants={[]} reload={() => Promise.resolve()} />)

  return screen.getByRole<HTMLInputElement>('textbox', { name: FIELD })
}

describe(AddSite, () => {
  it('cuts the path of a pasted address and says so', async () => {
    const field = setup()

    await userEvent.click(field)
    await userEvent.paste('https://hub.example.com/br')

    expect(field.value).toBe('https://hub.example.com/*')
    expect(screen.getByText('JWT Radar removed the path. A permission covers the whole website.')).toBeTruthy()
  })

  it('cuts the path when the field is left, but not while typing', async () => {
    const field = setup()

    await userEvent.type(field, 'https://hub.example.com/br')

    expect(field.value).toBe('https://hub.example.com/br')

    await userEvent.tab()

    expect(field.value).toBe('https://hub.example.com/*')
  })

  it('leaves an address without a path alone', async () => {
    const field = setup()

    await userEvent.type(field, 'example.com')
    await userEvent.tab()

    expect(field.value).toBe('example.com')
    expect(screen.queryByText(/Removed the path/)).toBeNull()
  })

  it('forgets the message when the user types again', async () => {
    const field = setup()

    await userEvent.click(field)
    await userEvent.paste('https://hub.example.com/br')
    await userEvent.type(field, 'x')

    expect(screen.queryByText(/Removed the path/)).toBeNull()
  })

  it('shows the reload notice only after a website was added', async () => {
    const field = setup()

    expect(screen.queryByText(NOTICE)).toBeNull()

    await userEvent.type(field, 'example.com')
    await userEvent.click(screen.getByRole('button', { name: '+ Add host' }))

    expect(await screen.findByText(NOTICE)).toBeTruthy()
  })

  it('shows no notice when Chrome did not grant access', async () => {
    granted = false

    const field = setup()

    await userEvent.type(field, 'example.com')
    await userEvent.click(screen.getByRole('button', { name: '+ Add host' }))

    expect(await screen.findByText('Chrome did not grant access. Nothing was added.')).toBeTruthy()
    expect(screen.queryByText(NOTICE)).toBeNull()
  })

  it('hides the notice when the user starts typing the next address', async () => {
    const field = setup()

    await userEvent.type(field, 'example.com')
    await userEvent.click(screen.getByRole('button', { name: '+ Add host' }))
    await screen.findByText(NOTICE)
    await userEvent.type(field, 'a')

    expect(screen.queryByText(NOTICE)).toBeNull()
  })

  it('shows the notice again after the restart that follows the first site, then clears the hash', () => {
    window.history.replaceState(null, '', '/#site-added')
    setup()

    expect(screen.getByText(NOTICE)).toBeTruthy()
    expect(window.location.hash).toBe('')
  })

  it('keeps the helper lines under the field, with the port range note last', () => {
    setup()

    expect(screen.getByText('You can use Chrome match patterns.')).toBeTruthy()
    expect(screen.getByText('JWT Radar scans only the websites you allow.')).toBeTruthy()
    expect(screen.getByText(/Port range shortcut:/)).toBeTruthy()
    expect(screen.queryByText(/After adding a website/)).toBeNull()
  })
})

describe(RelatedPanel, () => {
  function setupPanel(related: string[] = []) {
    render(<RelatedPanel site={SITE} prefs={panelPrefs(related)} grants={[SITE]} reload={() => Promise.resolve()} />)

    return screen.getByRole<HTMLInputElement>('textbox', { name: HOST_FIELD })
  }

  it('clears the host field once Chrome grants it and the host is saved', async () => {
    const field = setupPanel()

    await userEvent.type(field, HOST)
    await userEvent.click(screen.getByRole('button', { name: '+ Add related host' }))

    await waitFor(() => expect(field.value).toBe(''))
  })

  it('keeps the typed host when Chrome does not grant it, so it can be fixed', async () => {
    granted = false

    const field = setupPanel()

    await userEvent.type(field, HOST)
    await userEvent.click(screen.getByRole('button', { name: '+ Add related host' }))

    await waitFor(() => expect(chrome.permissions.request).toHaveBeenCalledTimes(1))
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })

    expect(field.value).toBe(HOST)
  })
})

describe('RelatedPanel add button', () => {
  function setupPanel(related: string[] = []) {
    render(<RelatedPanel site={SITE} prefs={panelPrefs(related)} grants={[SITE]} reload={() => Promise.resolve()} />)

    return screen.getByRole<HTMLInputElement>('textbox', { name: HOST_FIELD })
  }

  const addButton = () => screen.getByRole<HTMLButtonElement>('button', { name: '+ Add related host' })

  it('has no Close button: the chevron opens and closes the panel', () => {
    setupPanel()

    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  })

  it('is disabled while the field is empty or holds something that is not a host', async () => {
    const field = setupPanel()

    expect(addButton().disabled).toBe(true)

    await userEvent.type(field, '*.example.com')
    expect(addButton().disabled).toBe(true)
  })

  it('is enabled for a valid new host', async () => {
    const field = setupPanel()

    await userEvent.type(field, HOST)
    expect(addButton().disabled).toBe(false)
  })

  it('is disabled for a host that is already listed or is the website itself, and says why', async () => {
    const field = setupPanel(['https://api.example.com'])

    await userEvent.type(field, 'api.example.com')
    expect(addButton().disabled).toBe(true)
    expect(screen.getByText('This host is already allowed.')).toBeTruthy()

    await userEvent.clear(field)
    await userEvent.type(field, new URL(SITE.replaceAll('*', '')).host)
    expect(addButton().disabled).toBe(true)
  })
})

describe(WebsitesCard, () => {
  it('opens the wildcard grant that covers the site named in the hash', () => {
    const wildcard = 'https://*.staging.example.test/*'

    window.history.replaceState(null, '', `/#related=${encodeURIComponent(SITE)}`)

    const prefs = {
      relatedOrigins: {},
      relatedRanges: {},
      pausedOrigins: [],
    } as unknown as Prefs

    render(<WebsitesCard prefs={prefs} grants={[wildcard]} reload={() => Promise.resolve()} />)

    expect(screen.getByRole('textbox', { name: `Related host for ${wildcard}` })).toBeTruthy()
  })

  it('opens the related hosts panel of the site named in the hash, then removes the hash from the URL', () => {
    window.history.replaceState(null, '', `/#related=${encodeURIComponent(SITE)}`)

    const prefs = {
      relatedOrigins: {},
      relatedRanges: {},
      pausedOrigins: [],
    } as unknown as Prefs

    render(<WebsitesCard prefs={prefs} grants={[SITE]} reload={() => Promise.resolve()} />)

    expect(screen.getByRole('textbox', { name: HOST_FIELD })).toBeTruthy()
    expect(window.location.hash).toBe('')
  })

  it('keeps every related hosts panel closed without the hash', () => {
    const prefs = {
      relatedOrigins: {},
      relatedRanges: {},
      pausedOrigins: [],
    } as unknown as Prefs

    render(<WebsitesCard prefs={prefs} grants={[SITE]} reload={() => Promise.resolve()} />)

    expect(screen.queryByRole('textbox', { name: HOST_FIELD })).toBeNull()
  })
})

describe('port ranges in the Add field', () => {
  it('asks for every port of a range in one list', () => {
    expect(freshPatterns('localhost:8002-8004', [])).toEqual([
      'http://localhost:8002/*',
      'http://localhost:8003/*',
      'http://localhost:8004/*',
    ])
  })

  it('leaves out ports that are already allowed and says so in the preview', () => {
    const result = evaluatePattern('localhost:8000-8002', ['http://localhost:8001/*'])

    expect(result.valid).toBe(true)
    expect(result.preview).toContain('Will request http://localhost ports 8000 to 8002 (2 ports).')
    expect(result.preview).toContain('1 already allowed')
  })

  it('is not valid when every port is already allowed', () => {
    const result = evaluatePattern('localhost:8000-8001', ['http://localhost:8000/*', 'http://localhost:8001/*'])

    expect(result).toMatchObject({ valid: false, message: 'Every port in this range is already allowed.' })
  })

  it('keeps the single-site message for one allowed site', () => {
    expect(evaluatePattern('https://example.com', ['https://example.com/*']).message).toBe(
      'https://example.com/* is already allowed.'
    )
  })

  it('names the range error from the parser', () => {
    expect(evaluatePattern('localhost:8000-8100', []).message).toContain('at most 50 ports')
  })
})

describe('related host input errors', () => {
  it('shows why a wildcard port is refused, and keeps Add related host disabled', async () => {
    const user = userEvent.setup()

    render(<RelatedPanel site={SITE} prefs={panelPrefs([])} grants={[SITE]} reload={() => Promise.resolve()} />)

    const input = screen.getByRole<HTMLInputElement>('textbox', { name: HOST_FIELD })

    await user.type(input, 'localhost:800*')

    expect(screen.getByText(/Wildcards are not supported here/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '+ Add related host' }).hasAttribute('disabled')).toBe(true)
  })

  it('shows no error for a valid range', async () => {
    const user = userEvent.setup()

    render(<RelatedPanel site={SITE} prefs={panelPrefs([])} grants={[SITE]} reload={() => Promise.resolve()} />)

    const input = screen.getByRole<HTMLInputElement>('textbox', { name: HOST_FIELD })

    await user.click(input)
    await user.paste('localhost:8002-8005')

    expect(screen.queryByText(/Wildcards|not a valid host|at most/)).toBeNull()
  })
})

describe('related hosts saved from the panel', () => {
  beforeEach(() => {
    vi.mocked(getPrefs).mockReset()
    vi.mocked(setPrefs).mockReset()
    vi.stubGlobal('chrome', {
      permissions: {
        request: vi.fn(() => Promise.resolve(true)),
        remove: vi.fn(() => Promise.resolve(true)),
      },
    })
  })

  function renderPanel(prefs: Prefs) {
    vi.mocked(getPrefs).mockResolvedValue(prefs)
    render(<RelatedPanel site={SITE} prefs={prefs} grants={[SITE]} reload={() => Promise.resolve()} />)
  }

  it('saves a port range as one related entry', async () => {
    renderPanel({
      relatedOrigins: { [SITE]: [] },
      relatedRanges: {},
    } as unknown as Prefs)

    await userEvent.type(screen.getByRole('textbox', { name: HOST_FIELD }), 'localhost:8002-8005')
    await userEvent.click(screen.getByRole('button', { name: '+ Add related host' }))

    await waitFor(() =>
      expect(setPrefs).toHaveBeenCalledWith({
        relatedRanges: {
          [SITE]: [
            {
              origin: 'http://localhost',
              start: 8002,
              end: 8005,
            },
          ],
        },
      })
    )
  })

  it('removes one related host and gives its origin back to Chrome', async () => {
    renderPanel({
      relatedOrigins: { [SITE]: [HOST_ORIGIN] },
      relatedRanges: {},
    } as unknown as Prefs)

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))

    await waitFor(() =>
      expect(setPrefs).toHaveBeenCalledWith({
        relatedOrigins: { [SITE]: [] },
        relatedRanges: {},
      })
    )
    expect(chrome.permissions.remove).toHaveBeenCalledWith({ origins: [`${HOST_ORIGIN}/*`] })
  })

  it('removes a whole port range from its row', async () => {
    renderPanel({
      relatedOrigins: { [SITE]: [] },
      relatedRanges: {
        [SITE]: [
          {
            origin: 'http://localhost',
            start: 8002,
            end: 8003,
          },
        ],
      },
    } as unknown as Prefs)

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))

    await waitFor(() =>
      expect(setPrefs).toHaveBeenCalledWith({
        relatedOrigins: { [SITE]: [] },
        relatedRanges: { [SITE]: [] },
      })
    )
    expect(chrome.permissions.remove).toHaveBeenCalled()
  })

  it('removes the whole website only after confirmation, with its related hosts', async () => {
    vi.mocked(getPrefs).mockResolvedValue({ relatedOrigins: {}, relatedRanges: {} } as unknown as Prefs)

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const reload = vi.fn(() => Promise.resolve())

    render(
      <WebsitesCard
        prefs={
          {
            relatedOrigins: {},
            relatedRanges: {},
            pausedOrigins: [],
          } as unknown as Prefs
        }
        grants={[SITE]}
        reload={reload}
      />
    )

    await userEvent.click(screen.getByRole('button', { name: 'Remove website' }))

    await waitFor(() => expect(reload).toHaveBeenCalled())
    expect(confirm).toHaveBeenCalledWith(`Remove ${SITE} and its related hosts?`)
    expect(chrome.permissions.remove).toHaveBeenCalledWith({ origins: [SITE] })
    confirm.mockRestore()
  })
})

describe('related hosts disclosure and fresh patterns', () => {
  it('opens and closes the related hosts panel from its chevron', async () => {
    const prefs = {
      relatedOrigins: {},
      relatedRanges: {},
      pausedOrigins: [],
    } as unknown as Prefs

    render(<WebsitesCard prefs={prefs} grants={[SITE]} reload={() => Promise.resolve()} />)

    const disclosure = screen.getByRole('button', { name: /Related hosts/, expanded: false })

    await userEvent.click(disclosure)
    expect(disclosure.getAttribute('aria-expanded')).toBe('true')

    await userEvent.click(disclosure)
    expect(disclosure.getAttribute('aria-expanded')).toBe('false')
  })

  it('asks for nothing when the input is not a valid host or range', () => {
    expect(freshPatterns('*:8000-8001', [])).toEqual([])
  })
})
