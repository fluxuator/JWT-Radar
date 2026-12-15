import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.spec.{ts,tsx}', 'scripts/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.spec.{ts,tsx}', 'src/testing/**'],
      // Floors at the measured coverage on 2026-12-15. Raise them when coverage grows, never lower them.
      thresholds: {
        statements: 93,
        branches: 86,
        functions: 89,
        lines: 93,
      },
    },
  },
})
