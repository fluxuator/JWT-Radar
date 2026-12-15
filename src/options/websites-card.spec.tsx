// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { Prefs } from '../lib/prefs'

import { AddSite, RelatedPanel, WebsitesCard } from './websites-card'

vi.mock('../lib/prefs', () => ({
  getPrefs: vi.fn(() => Promise.resolve({ relatedOrigins: {} })),
  setPrefs: vi.fn(() => Promise.resolve()),
}))

const FIELD = 'Website or match pattern'
const SITE = 'https://oms-uat.train-dev.flix.tech/*'
const HOST_FIELD = `Related host for ${SITE}`
const HOST = 'krokodil-uat.train-dev.flix.tech'

const NOTICE = 'Website added. Reload its open tabs to start monitoring.'

let granted: boolean

beforeEach(() => {
  granted = true
  window.history.replaceState(null, '', '/')
  vi.stubGlobal('chrome', { permissions: { request: vi.fn(() => Promise.resolve(granted)) } })
})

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
    expect(screen.getByText('Removed the path: a permission covers the whole website.')).toBeTruthy()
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
    await userEvent.click(screen.getByRole('button', { name: '+ Add' }))

    expect(await screen.findByText(NOTICE)).toBeTruthy()
  })

  it('shows no notice when Chrome did not grant access', async () => {
    granted = false

    const field = setup()

    await userEvent.type(field, 'example.com')
    await userEvent.click(screen.getByRole('button', { name: '+ Add' }))

    expect(await screen.findByText('Chrome did not grant access. Nothing was added.')).toBeTruthy()
    expect(screen.queryByText(NOTICE)).toBeNull()
  })

  it('hides the notice when the user starts typing the next address', async () => {
    const field = setup()

    await userEvent.type(field, 'example.com')
    await userEvent.click(screen.getByRole('button', { name: '+ Add' }))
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

  it('keeps only the two helper lines under the field', () => {
    setup()

    expect(screen.getByText('Supports Chrome match patterns.')).toBeTruthy()
    expect(screen.getByText('Only explicitly allowed websites are monitored.')).toBeTruthy()
    expect(screen.queryByText(/After adding a website/)).toBeNull()
  })
})

describe(RelatedPanel, () => {
  function setupPanel() {
    render(<RelatedPanel site={SITE} related={[]} reload={() => Promise.resolve()} onClose={vi.fn()} />)

    return screen.getByRole<HTMLInputElement>('textbox', { name: HOST_FIELD })
  }

  it('clears the host field once Chrome grants it and the host is saved', async () => {
    const field = setupPanel()

    await userEvent.type(field, HOST)
    await userEvent.click(screen.getByRole('button', { name: 'Add host' }))

    await waitFor(() => expect(field.value).toBe(''))
  })

  it('keeps the typed host when Chrome does not grant it, so it can be fixed', async () => {
    granted = false

    const field = setupPanel()

    await userEvent.type(field, HOST)
    await userEvent.click(screen.getByRole('button', { name: 'Add host' }))

    await waitFor(() => expect(chrome.permissions.request).toHaveBeenCalledTimes(1))
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })

    expect(field.value).toBe(HOST)
  })
})

describe(WebsitesCard, () => {
  it('opens the related hosts panel of the site named in the hash, then removes the hash from the URL', () => {
    window.history.replaceState(null, '', `/#related=${encodeURIComponent(SITE)}`)

    const prefs = { relatedOrigins: {}, pausedOrigins: [] } as unknown as Prefs

    render(<WebsitesCard prefs={prefs} grants={[SITE]} reload={() => Promise.resolve()} />)

    expect(screen.getByRole('textbox', { name: HOST_FIELD })).toBeTruthy()
    expect(window.location.hash).toBe('')
  })

  it('keeps every related hosts panel closed without the hash', () => {
    const prefs = { relatedOrigins: {}, pausedOrigins: [] } as unknown as Prefs

    render(<WebsitesCard prefs={prefs} grants={[SITE]} reload={() => Promise.resolve()} />)

    expect(screen.queryByRole('textbox', { name: HOST_FIELD })).toBeNull()
  })
})
