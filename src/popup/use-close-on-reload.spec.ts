// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/preact'

import { useCloseOnReload } from './use-close-on-reload'

type Listener = (tabId: number, change: { status?: string }) => void

let listeners: Set<Listener>

beforeEach(() => {
  listeners = new Set()
  vi.stubGlobal('chrome', {
    tabs: {
      onUpdated: {
        addListener: (listener: Listener) => listeners.add(listener),
        removeListener: (listener: Listener) => listeners.delete(listener),
      },
    },
  })
})

afterEach(() => {
  // Unmount first: the hook removes its listener through the stubbed chrome.
  cleanup()
  vi.unstubAllGlobals()
})

const emit = (tabId: number, status: string): void => listeners.forEach((listener) => listener(tabId, { status }))

describe(useCloseOnReload, () => {
  it('closes when its tab starts loading', () => {
    const close = vi.fn()

    renderHook(() => useCloseOnReload(5, true, close))
    emit(5, 'loading')

    expect(close).toHaveBeenCalledOnce()
  })

  it('ignores other tabs and other changes', () => {
    const close = vi.fn()

    renderHook(() => useCloseOnReload(5, true, close))
    emit(6, 'loading')
    emit(5, 'complete')

    expect(close).not.toHaveBeenCalled()
  })

  it('does nothing when it is not active, for example while tokens are listed', () => {
    const close = vi.fn()

    renderHook(() => useCloseOnReload(5, false, close))
    emit(5, 'loading')

    expect(close).not.toHaveBeenCalled()
    expect(listeners.size).toBe(0)
  })

  it('stops listening when the popup unmounts', async () => {
    const { unmount } = renderHook(() => useCloseOnReload(5, true, vi.fn()))

    await waitFor(() => expect(listeners.size).toBe(1))
    unmount()

    await waitFor(() => expect(listeners.size).toBe(0))
  })
})
