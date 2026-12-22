import { cleanup } from '@testing-library/preact'
import { act } from 'preact/test-utils'

// Preact runs effects, and the cleanups of unmounted components, after paint. This unmounts every component and then
// lets those cleanups run while the test still has its Chrome and DOM globals. Otherwise a cleanup fails later with
// "chrome is not defined" or "document is not defined". Hooks run in registration order (see vitest.config.ts), so
// this runs before a spec's own afterEach removes its stubs.
afterEach(async () => {
  void act(() => {
    cleanup()
  })

  if (vi.isFakeTimers()) {
    vi.runOnlyPendingTimers()
  } else {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
  }
})
