import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { dedupe: ['preact'] },
  test: {
    environment: 'node',
    // Specs find elements by class, so CSS modules keep the names as written.
    css: {
      modules: {
        classNameStrategy: 'non-scoped',
      },
    },
    globals: true,
    setupFiles: ['src/testing/flush-effects.ts'],
    sequence: {
      hooks: 'list',
    },
    // coverage/junit/unit.xml feeds Codecov's test results (slow and flaky tests). Written only in CI, the terminal stays readable.
    reporters: process.env.CI ? ['default', ['junit', { outputFile: 'coverage/junit/unit.xml' }]] : ['default'],
    include: ['src/**/*.spec.{ts,tsx}', 'scripts/**/*.spec.ts'],
    // Visual specs run in a real browser through vitest.visual.config.ts.
    exclude: [...configDefaults.exclude, 'src/visual/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      // Its own folder: Vitest empties it before a run, and the other test output lives in coverage/ too.
      reportsDirectory: 'coverage/unit',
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
