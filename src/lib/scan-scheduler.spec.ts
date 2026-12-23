import { ScanDeps, ScanScheduler } from './scan-scheduler'

function makeDeps() {
  const render = vi.fn<(tabId: number, frame: number) => void>()
  const done = vi.fn<(tabId: number) => void>()
  const schedule = vi.fn((callback: () => void, ms: number) => setTimeout(callback, ms))
  const cancelSchedule = vi.fn((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>))
  const deps: ScanDeps = {
    render,
    done,
    schedule,
    cancelSchedule,
  }

  return {
    deps,
    render,
    done,
    schedule,
    cancelSchedule,
  }
}

describe('ScanScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders 24 frames 40 ms apart, then reports done', () => {
    const { deps, render, done } = makeDeps()
    const scheduler = new ScanScheduler(deps)

    scheduler.start(7)
    expect(render).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(40 * 23)
    expect(render).toHaveBeenCalledTimes(24)
    expect(render.mock.calls.at(-1)).toEqual([7, 23])
    expect(done).not.toHaveBeenCalled()
    vi.advanceTimersByTime(40)
    expect(done).toHaveBeenCalledWith(7)
    expect(scheduler.isRunning(7)).toBe(false)
  })

  it('stops rendering after cancel and never reports done', () => {
    const { deps, render, done } = makeDeps()
    const scheduler = new ScanScheduler(deps)

    scheduler.start(7)
    vi.advanceTimersByTime(100)
    scheduler.cancel(7)

    const callsAtCancel = render.mock.calls.length

    vi.advanceTimersByTime(5000)
    expect(render).toHaveBeenCalledTimes(callsAtCancel)
    expect(done).not.toHaveBeenCalled()
  })

  it('a second start cancels the first run for the same tab', () => {
    const { deps, render, done } = makeDeps()
    const scheduler = new ScanScheduler(deps)

    scheduler.start(7)
    vi.advanceTimersByTime(40)
    scheduler.start(7)
    vi.advanceTimersByTime(40 * 24)
    expect(done).toHaveBeenCalledTimes(1)

    const framesRendered = render.mock.calls.filter(([, frame]) => frame === 0).length

    expect(framesRendered).toBe(2)
  })

  it('keeps runs for different tabs independent', () => {
    const { deps, done } = makeDeps()
    const scheduler = new ScanScheduler(deps)

    scheduler.start(1)
    scheduler.start(2)
    scheduler.cancel(1)
    vi.advanceTimersByTime(40 * 24)
    expect(done).toHaveBeenCalledWith(2)
    expect(done).not.toHaveBeenCalledWith(1)
  })
})
