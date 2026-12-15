// Content script for allowed sites only: it is registered per granted origin by the background.
// Its imports are erased or bundled into this single classic script; no module loader is needed at runtime.

import { startPageReader } from './page-reader'

type Guarded = { __jwtRadarContentLoaded?: boolean }

const guarded = globalThis as Guarded

// The script can be injected again into a page that already runs it (a new grant, a restart). Start once.
if (!guarded.__jwtRadarContentLoaded) {
  guarded.__jwtRadarContentLoaded = true
  startPageReader()
}
