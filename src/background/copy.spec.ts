// @vitest-environment jsdom
import { toastView } from '../lib/toast'

import { copyTextToTab, showToastInPage, showToastInTab, writeClipboardInPage } from './copy'

type Executor = (...args: unknown[]) => Promise<unknown>

function stubScripting(executeScript: Executor): void {
  vi.stubGlobal('chrome', {
    scripting: { executeScript },
  })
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
    expect(executeScript).toHaveBeenCalledWith(
      expect.objectContaining({
        target: { tabId: 9 },
        args: ['abc.def.ghi'],
      })
    )
  })
})

describe(showToastInTab, () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports whether the page drew the toast', async () => {
    stubScripting(() => Promise.resolve([{ result: true }]))
    expect(
      await showToastInTab(
        3,
        toastView({
          tone: 'success',
          message: 'Copied',
          autoClearSeconds: null,
          theme: 'light',
        })
      )
    ).toBe(true)
  })

  it('reports failure when injection throws', async () => {
    stubScripting(() => Promise.reject(new Error('Cannot access contents of the page')))
    expect(
      await showToastInTab(
        3,
        toastView({
          tone: 'error',
          message: 'Failed',
          autoClearSeconds: null,
          theme: 'dark',
        })
      )
    ).toBe(false)
  })
})

describe(writeClipboardInPage, () => {
  const setClipboard = (writeText: (text: string) => Promise<void>) =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

  afterEach(() => {
    Reflect.deleteProperty(document, 'execCommand')
  })

  it('writes with the clipboard API when the page allows it', async () => {
    const writeText = vi.fn(() => Promise.resolve())

    setClipboard(writeText)

    expect(await writeClipboardInPage('a.b.c')).toBe(true)
    expect(writeText).toHaveBeenCalledWith('a.b.c')
  })

  it('falls back to a hidden field and execCommand, then removes the field', async () => {
    let copiedValue = ''

    setClipboard(() => Promise.reject(new Error('Document is not focused.')))
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: vi.fn(() => {
        copiedValue = document.querySelector('textarea')?.value ?? ''

        return true
      }),
    })

    expect(await writeClipboardInPage('a.b.c')).toBe(true)
    expect(copiedValue).toBe('a.b.c')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('reports failure when the fallback cannot copy either', async () => {
    setClipboard(() => Promise.reject(new Error('Document is not focused.')))
    Object.defineProperty(document, 'execCommand', { configurable: true, value: () => false })

    expect(await writeClipboardInPage('a.b.c')).toBe(false)
  })
})

describe(showToastInPage, () => {
  let shadow: ShadowRoot | undefined
  let reducedMotion = false

  beforeEach(() => {
    vi.useFakeTimers()
    reducedMotion = false
    vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }))

    const { attachShadow } = Object.getOwnPropertyDescriptors(Element.prototype)
    const attach = attachShadow.value as (this: Element, init: ShadowRootInit) => ShadowRoot

    vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, init) {
      shadow = attach.call(this, { ...init, mode: 'open' })

      return shadow
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.getElementById('jwt-radar-toast-host')?.remove()
  })

  const view = (overrides: Partial<Parameters<typeof toastView>[0]> = {}) =>
    toastView({
      tone: 'success',
      message: 'Token copied',
      autoClearSeconds: null,
      theme: 'light',
      ...overrides,
    })

  it('draws the message as a polite status and removes it after its duration', () => {
    expect(showToastInPage(view())).toBe(true)

    const host = document.getElementById('jwt-radar-toast-host')

    expect(host?.style.pointerEvents).toBe('none')
    expect(shadow?.querySelector('[role="status"]')?.textContent).toBe('JWT RadarToken copied')
    expect(shadow?.querySelector('.bar')).not.toBeNull()

    vi.advanceTimersByTime(2500)

    expect(document.getElementById('jwt-radar-toast-host')).toBeNull()
  })

  it('shows the auto-clear line when there is one', () => {
    showToastInPage(view({ autoClearSeconds: 30 }))

    expect(shadow?.querySelector('.detail')?.textContent).toBe('Auto-clear in 30 seconds')
  })

  it('replaces a toast that is still on the page', () => {
    showToastInPage(view({ message: 'First' }))
    showToastInPage(view({ tone: 'error', message: 'Second' }))

    expect(document.querySelectorAll('#jwt-radar-toast-host')).toHaveLength(1)
    expect(shadow?.querySelector('.message')?.textContent).toBe('Second')
  })

  it('draws no progress bar with reduced motion', () => {
    reducedMotion = true
    showToastInPage(view({ tone: 'info', message: 'Nothing to copy' }))

    expect(shadow?.querySelector('.bar')).toBeNull()
  })

  it('gives up on a page without constructable stylesheets', () => {
    vi.stubGlobal('CSSStyleSheet', undefined)

    expect(showToastInPage(view())).toBe(false)
  })

  it('gives up when the page refuses the stylesheet', () => {
    vi.spyOn(CSSStyleSheet.prototype, 'replaceSync').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(showToastInPage(view())).toBe(false)
  })
})
