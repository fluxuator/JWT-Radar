import a11yConfig from '@fluxuator/eslint-config/a11y'
import { allSupportedFiles } from '@fluxuator/eslint-config/config'
import reactConfig from '@fluxuator/eslint-config/react'
import reactTypedConfig from '@fluxuator/eslint-config/react/typed'
import reactTestingLibraryConfig from '@fluxuator/eslint-config/react-testing-library'
import vitestConfig from '@fluxuator/eslint-config/vitest'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import checkFile from 'eslint-plugin-check-file'

export default [
  ...reactConfig,
  ...reactTypedConfig,
  ...reactTestingLibraryConfig,
  ...a11yConfig,
  ...vitestConfig,
  {
    // The repo has no tsconfig path aliases, so there is nothing for an alias-depth rule to enforce. These
    // catch the import mistakes that matter here: cycles between modules, paths like "./lib/../x", self
    // imports and imports reaching into another package.
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver()],
    },
    rules: {
      'import/no-cycle': 'error',
      'import/no-useless-path-segments': 'error',
      'import/no-self-import': 'error',
      'import/no-relative-packages': 'error',
    },
  },
  {
    // File and directory names are kebab-case. Middle extensions such as .spec, .test, .config and .d are allowed.
    // Names that other tools require (README.md, LICENSE, SKILL.md) are not source files, so they are out of scope.
    files: ['{src,scripts}/**/*.{ts,tsx,mjs}'],
    plugins: { 'check-file': checkFile },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx,mjs}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { '{src,scripts}/**/': 'KEBAB_CASE' }],
    },
  },
  {
    // Preact sets SVG presentation attributes only under their kebab-case names (stroke-width), not camelCase, and it
    // also expects spellcheck in lowercase. The React rule expects the camelCase names, so it is off for the source.
    files: ['src/**/*.tsx'],
    rules: { 'react/dom-no-unknown-property': 'off' },
  },
  {
    files: allSupportedFiles,
    rules: {
      'fluxuator/expand-objects': 'warn',
    },
  },
]
