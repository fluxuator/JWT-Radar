import { SCAN_FRAME_COUNT, SCAN_FRAME_MS } from './icon-state'

export interface ScanDeps {
  render(tabId: number, frame: number): void
  done(tabId: number): void
  schedule(callback: () => void, ms: number): unknown
  cancelSchedule(handle: unknown): void
}

interface Run {
  handle: unknown
}

/**
 * Plays one clockwise rotation per tab. Starting again cancels the previous run, and cancel() stops
 * the run before its next frame. Timers are injected so the logic is testable without Chrome.
 */
export class ScanScheduler {
  private readonly runs = new Map<number, Run>()

  constructor(
    private readonly deps: ScanDeps,
    private readonly frameCount = SCAN_FRAME_COUNT,
    private readonly frameMs = SCAN_FRAME_MS
  ) {}

  isRunning(tabId: number): boolean {
    return this.runs.has(tabId)
  }

  start(tabId: number): void {
    this.cancel(tabId)
    this.step(tabId, 0)
  }

  cancel(tabId: number): void {
    const run = this.runs.get(tabId)

    if (!run) {
      return
    }
    this.deps.cancelSchedule(run.handle)
    this.runs.delete(tabId)
  }

  private step(tabId: number, frame: number): void {
    if (frame >= this.frameCount) {
      this.runs.delete(tabId)
      this.deps.done(tabId)

      return
    }

    const run: Run = { handle: undefined }

    this.runs.set(tabId, run)
    this.deps.render(tabId, frame)
    run.handle = this.deps.schedule(() => {
      if (this.runs.get(tabId) !== run) {
        return
      }
      this.step(tabId, frame + 1)
    }, this.frameMs)
  }
}
