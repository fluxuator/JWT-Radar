import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.spec.{ts,tsx}', 'scripts/**/*.spec.ts'],
    // Visual specs run in a real browser through vitest.visual.config.ts.
    exclude: [...configDefaults.exclude, 'src/visual/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      // src/visual runs in the browser through test:visual, so its geometry rules are not unit-test coverage.
      exclude: ['src/**/*.spec.{ts,tsx}', 'src/testing/**', 'src/visual/**'],
      // Floors at the measured coverage on 2026-12-15. Raise them when coverage grows, never lower them.
      thresholds: {
        statements: 93,
        branches: 86,
        functions: 90,
        lines: 93,
      },
    },
  },
})
