// @vitest-environment jsdom
import {
  COMPACT_MIN_ROWS,
  holdPopupHeight,
  isCompactLayout,
  LAYOUT_TRANSITION_MS,
  releasePopupHeight,
} from './list-layout'

describe(isCompactLayout, () => {
  it('stays normal for a short list and takes the compact layout when expired tokens are shown', () => {
    expect(isCompactLayout(1, false)).toBe(false)
    expect(isCompactLayout(COMPACT_MIN_ROWS, false)).toBe(false)
    expect(isCompactLayout(1, true)).toBe(true)
  })

  it('takes the compact layout for a long list, whatever the user did', () => {
    expect(isCompactLayout(COMPACT_MIN_ROWS + 1, false)).toBe(true)
    expect(isCompactLayout(COMPACT_MIN_ROWS + 1, true)).toBe(true)
  })

  it('depends only on its inputs, so the layout cannot flip back and forth', () => {
    expect([isCompactLayout(4, false), isCompactLayout(4, false), isCompactLayout(4, false)]).toEqual([
      true,
      true,
      true,
    ])
  })
})

describe('holding the popup height', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    document.body.getBoundingClientRect = () => ({ height: 442 }) as DOMRect
  })

  afterEach(() => {
    releasePopupHeight(0)
    vi.runAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('freezes the current height at once and lets go after the layout change has ended', () => {
    holdPopupHeight()

    expect(document.body.style.height).toBe('442px')
    expect(document.body.classList.contains('is-held')).toBe(true)

    releasePopupHeight()
    vi.advanceTimersByTime(LAYOUT_TRANSITION_MS - 1)

    expect(document.body.style.height).toBe('442px')

    vi.advanceTimersByTime(1)

    expect(document.body.style.height).toBe('')
    expect(document.body.classList.contains('is-held')).toBe(false)
  })

  it('lets go at once with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    holdPopupHeight()
    releasePopupHeight()
    vi.advanceTimersByTime(0)

    expect(document.body.style.height).toBe('')
  })

  it('keeps the height when the user toggles again before the release, so rapid clicks never shrink the popup', () => {
    holdPopupHeight()
    releasePopupHeight()
    vi.advanceTimersByTime(100)
    holdPopupHeight()
    vi.advanceTimersByTime(1000)

    expect(document.body.style.height).toBe('442px')
    expect(document.body.classList.contains('is-held')).toBe(true)
  })
})
