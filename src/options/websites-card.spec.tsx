// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { AddSite } from './websites-card'

const FIELD = 'Website or match pattern'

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
