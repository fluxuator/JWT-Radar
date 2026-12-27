import { defineExtension } from '@fluxuator/plugwright/bundler'

import { manifest } from './src/manifest.ts'

export default defineExtension({
  manifest,
  bundler: {
    // Chrome is the only target, so the build goes straight into dist/.
    outDirTemplate: '',
    // Source maps let the end-to-end coverage report point to src/.
    vite: () => ({
      build: { sourcemap: process.env.E2E_COVERAGE === '1' },
      // Every class gets a unique hash. The `jr-<name>--` prefix stays readable, so e2e/classes.ts can find it.
      css: {
        modules: {
          generateScopedName: 'jr-[local]--[hash:base64:5]',
        },
      },
    }),
  },
})
