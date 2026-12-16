import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

// Visual rules run in a real Chromium, headless, in a separate process. Nothing opens on the desktop.
export default defineConfig({
  test: {
    globals: true,
    include: ['src/visual/**/*.spec.tsx'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
})
