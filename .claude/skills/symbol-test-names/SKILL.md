---
name: symbol-test-names
description: Use when writing or editing a *.spec.ts or *.spec.tsx file, or when renaming a function, class or component that has tests. Names describe and it blocks after the symbol itself, not a string copy of its name.
---

# Symbol test names

Tests in this repo name their `describe` block after the code under test. Pass the symbol, not a string, so
Vitest reads its name and a rename in the editor or TypeScript updates the test too.

## Rule

- Function or class under test: `describe(formatShortcut, () => { ... })`
  - Vitest uses `formatShortcut.name` as the block title.
  - Wrong: `describe('formatShortcut', ...)`. A rename leaves the string behind, and grep is the only way to find it.
- Preact component under test: `describe(PopupHeader, () => { ... })`. Same rule.
- A method: `describe(JwtStore.prototype.add, ...)`, or pass the class and name the method in `it`.
- Plain behaviour with no single symbol (a flow, a whole screen): keep a string, such as `describe('settings page', ...)`.
- `it` titles stay sentences about behaviour. They do not repeat the symbol name as a string.

## Why

A string title is invisible to rename refactoring. A symbol reference is renamed with the code, so the test title
follows it. Vitest prints the same title, so reports do not change.

## Checks

- `pnpm exec vitest run <file> --reporter=verbose` shows the block title as the symbol name.
- `pnpm check-types` fails if the symbol was renamed without updating the reference.
- Before committing a new spec, search it for `describe('` and convert any string that names a symbol that exists.
