import { CoverageReport } from 'monocart-coverage-reports'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { RAW_DIR } from './coverage-paths.ts'

/**
 * Builds the end-to-end coverage report from the raw V8 results in coverage/e2e-raw/ (`E2E_COVERAGE=1 pnpm test:e2e`,
 * then `pnpm e2e:coverage`). Source maps lead back to src/, so only the project's own files are listed. The lcov file
 * is what CI sends to Codecov under the `e2e` flag.
 */
if (!existsSync(RAW_DIR)) {
  throw new Error(
    'No raw coverage in coverage/e2e-raw/. Build with E2E_COVERAGE=1 and run the tests with E2E_COVERAGE=1.'
  )
}

const report = new CoverageReport({
  name: 'JWT Radar end-to-end coverage',
  outputDir: join(import.meta.dirname, '..', 'coverage', 'e2e'),
  reports: ['v8', 'lcovonly', 'console-summary'],
  sourceFilter: (sourcePath: string) => sourcePath.startsWith('src/') && !/\.spec\.tsx?$/.test(sourcePath),
  sourcePath: (filePath: string) => filePath.replace(/^(\.\.\/)+/, ''),
})

for (const file of readdirSync(RAW_DIR).filter((name) => name.endsWith('.json'))) {
  await report.add(JSON.parse(readFileSync(join(RAW_DIR, file), 'utf8')))
}

await report.generate()
