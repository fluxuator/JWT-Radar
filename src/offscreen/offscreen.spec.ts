// @vitest-environment jsdom
import { Mock } from 'vitest'

type Listener = (
  message: unknown,
  sender: chrome.runtime.MessageSender,
  sendResponse: (value: unknown) => void
) => boolean

let listener: Listener
let execCommand: Mock

beforeAll(async () => {
  let captured: Listener | undefined

  vi.stubGlobal('chrome', {
    runtime: {
      id: 'ext-id',
      onMessage: {
        addListener: (fn: Listener) => {
          captured = fn
        },
      },
    },
  })
  execCommand = vi.fn(() => true)
  Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true })
  await import('./offscreen')
  listener = captured as Listener
})

afterAll(() => {
  vi.unstubAllGlobals()
})

const fromWorker = { id: 'ext-id' } as chrome.runtime.MessageSender
const fromContentScript = {
  id: 'ext-id',
  tab: { id: 7 },
} as chrome.runtime.MessageSender

describe('offscreen message listener', () => {
  it('does not answer a message that a content script sends', () => {
    const sendResponse = vi.fn()

    const keepOpen = listener({ type: 'reader-status' }, fromContentScript, sendResponse)

    expect(keepOpen).toBe(false)
    expect(sendResponse).not.toHaveBeenCalled()
    expect(execCommand).not.toHaveBeenCalled()
  })

  it('does not answer or write for a worker message that is not a clipboard request', () => {
    const sendResponse = vi.fn()

    listener({ type: 'diagnostics' }, fromWorker, sendResponse)

    expect(sendResponse).not.toHaveBeenCalled()
    expect(execCommand).not.toHaveBeenCalled()
  })

  it('writes and answers a clipboard write from the service worker', () => {
    const sendResponse = vi.fn()

    listener({ op: 'write', text: 'abc' }, fromWorker, sendResponse)

    expect(execCommand).toHaveBeenCalledWith('copy')
    expect(sendResponse).toHaveBeenCalledWith({ ok: true })
    execCommand.mockClear()
  })
})
