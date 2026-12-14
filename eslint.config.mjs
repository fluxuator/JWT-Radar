import a11yConfig from 'eslint-config-fluxuator/a11y'
import reactConfig from 'eslint-config-fluxuator/react'
import reactTypedConfig from 'eslint-config-fluxuator/react/typed'
import reactTestingLibraryConfig from 'eslint-config-fluxuator/react-testing-library'
import vitestConfig from 'eslint-config-fluxuator/vitest'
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
]
