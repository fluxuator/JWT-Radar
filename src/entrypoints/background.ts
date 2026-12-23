import { defineBackground } from 'wxt/utils/define-background'

// The import registers every listener while the worker starts. Chrome drops events for listeners added later.
import '../background'

export default defineBackground({ type: 'module', main: () => undefined })
