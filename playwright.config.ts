import { defineConfig } from 'playwright/test'

// End-to-end tests run the built extension in a real Chromium. They need dist/ (`pnpm build:dev` or `pnpm build`).
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: 'coverage/e2e-results',
  // One browser profile per test file, run one after another: extensions and a shared service worker do not mix with
  // parallel workers on one machine.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'coverage/e2e-report', open: 'never' }],
    ['junit', { outputFile: 'coverage/junit/e2e.xml' }],
  ],
  use: { trace: 'retain-on-failure' },
})
