import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

// Visual rules run in a real Chromium, headless, in a separate process. Nothing opens on the desktop.
export default defineConfig({
  resolve: { dedupe: ['preact'] },
  // The inspector imports temporal-polyfill. Listing it up front stops Vite from reloading the page mid-run.
  optimizeDeps: { include: ['temporal-polyfill'] },
  test: {
    globals: true,
    include: ['src/visual/**/*.spec.tsx'],
    attachmentsDir: 'coverage/visual',
    browser: {
      enabled: true,
      headless: true,
      screenshotDirectory: 'coverage/visual',
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
})
