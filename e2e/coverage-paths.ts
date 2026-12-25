import { join } from 'node:path'

/** Where the raw coverage of each test is written, read back by `pnpm e2e:coverage`. */
export const RAW_DIR = join(import.meta.dirname, '..', 'coverage', 'e2e-raw')
