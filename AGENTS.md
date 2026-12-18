# AGENTS.md

Shared instructions for AI coding agents working on JWT Radar. Claude Code reads this file through `CLAUDE.md`,
other agents read it directly.

JWT Radar is a Chrome extension (Manifest V3) that finds JWTs used by sites the user explicitly allows, copies
them, and decodes them in a DevTools panel.

## Commands

- `pnpm build`: release-style build into `dist/`. Do not use it to test in Chrome
- `pnpm build:dev`: one development build into `dist/`, numbered `<version>.<n>`. Use this for every build meant for loading or checking in Chrome. Confirm the `.<n>` suffix in `dist/manifest.json`
- `pnpm dev`: development build that rebuilds `dist/` on every save (watch mode)
- `pnpm test`: Vitest, specs live next to the code as `*.spec.ts` or `*.spec.tsx`
- `pnpm test:visual`: geometry rules (focus outlines, popovers) in headless Chromium, specs in `src/visual/`
- `pnpm test:e2e`: the built extension in a real Chromium against a test site (needs `dist/`, so run `pnpm build:dev` first), in `e2e/`. Writes screenshots of every state and mode to `e2e/screenshots/`. See `e2e/README.md`
- `pnpm lint` / `pnpm lint:fix`: ESLint with `eslint-config-fluxuator`
- `pnpm check-types`: TypeScript check
- `pnpm format:check`: Prettier check (CI runs it, so run it before pushing)
- `pnpm package`: build and zip the extension into `release/`

## UI changes

The popup, Settings and DevTools panel are one product. Before any UI change, follow the "UI consistency rules" and
"Popup and DevTools UI" sections of `docs/ui-spec.md`. The spec is the only
place for dimensions, colours, typography, spacing and state definitions.

- Reuse shared components and design tokens. Do not duplicate a component for another screen.
- Form fields, focus rings, validation messages and disabled states follow the "Form controls, focus and validation"
  section of `docs/ui-spec.md`. Fix them in the shared component or token, never with a page-level override.
- Corner radii come from the `--radius-*` tokens in `src/ui/theme.css`, documented under "Corner radius" in
  `docs/ui-spec.md`. A component never writes a px radius. The system is pill-based: single-line controls use
  `--radius-control` (a pill), icon-only buttons use `--radius-icon` (a circle), and multiline or content containers
  use a soft rectangle (12px or 16px). New components follow this; do not add a rectangular control radius.
- Interaction (hover, pressed, focus, transitions) follows the "Interaction" section of `docs/ui-spec.md`. Only the
  circular radar actions of the Popup lift and scale; ordinary controls change colour only. Use the `--duration-*` and
  `--ease-interact` tokens, never a literal duration.
- Keep previously approved design and interaction decisions. Do not reintroduce removed elements.
- Check every affected screen and state for regressions, in light and dark themes.
- Do not make isolated visual fixes that create inconsistencies elsewhere.
- Report intentional deviations and anything not visually verified. Do not claim visual verification without it.

## Language and tooling

- TypeScript first. Use it for source, specs, configs and scripts whenever the tool loads TypeScript itself, or
  Node 24+ runs it through type stripping (scripts in `scripts/` run this way with plain `node`).
- Use JavaScript (`.mjs`) only where the tool cannot load TypeScript without an extra loader. Example:
  `eslint.config.mjs`. Release config is `.releaserc.json`, which is static JSON with schema support.
- A small, widely used dev dependency such as `tsx` is acceptable when it makes a TypeScript config or script
  work. Do not add a dependency just to load one config.
- Use pnpm. Install only package versions that are at least 7 days old (`minimumReleaseAge` in
  `pnpm-workspace.yaml`). The one exception is `eslint-config-fluxuator`, which the maintainer owns and has
  exempted via `minimumReleaseAgeExclude`.

## Conventions

- Single quotes, 120-character lines, no semicolons (ESLint and Prettier enforce it).
- No em dashes or en dashes anywhere: code, comments, docs, commits, PR text. Use a hyphen, comma, colon or
  parentheses.
- File and directory names are kebab-case, components and hooks included: `options-page.tsx` exports `OptionsPage`,
  `use-cleanup-countdown.ts` exports `useCleanupCountdown`. Identifiers keep their usual case (PascalCase for
  components and types, camelCase for functions, hooks and variables). Middle extensions stay: `.spec`, `.test`,
  `.config`, `.d`. `eslint-plugin-check-file` enforces this as an error for `src/` and `scripts/` (`pnpm lint`, also
  run by CI). Names that other tools or conventions require are exempt and not linted: `README.md`, `AGENTS.md`,
  `CLAUDE.md`, `CHANGELOG.md`, `LICENSE`, `PRIVACY.md`, `SECURITY.md`, `.claude/skills/*/SKILL.md` and dotfiles.
- Dates through `temporal-polyfill`, never native `Date`.
- Runtime dependencies are `temporal-polyfill` and React (`react`, `react-dom`), the latter only for the popup,
  Settings and DevTools panel pages. The service worker, content scripts, offscreen document and `lib/` stay
  framework-free and import no React. No remote code, no analytics, no network calls for tokens.
- Tokens live only in `chrome.storage.session`. Never write them to disk, logs or the network.
- Tests use synthetic JWTs only. Never put real tokens or production credentials in tests or fixtures.
- Specs sit next to the code (`*.spec.ts`, `*.spec.tsx` for React). Shared test helpers go in `src/testing/`.
- Tests are a must-have. Every behaviour change ships with a test that fails without it, and a gap found later
  (code that no spec reaches, such as wiring inside `src/background/index.ts`) is closed with a test before a release,
  not noted and left. If code is hard to test, move the logic into a module that can be (see `restart.ts`) and keep
  the entry file thin. Do not release or merge with a known untested behaviour. A check that only a person did by
  hand is reported as manual, never as covered. What jsdom cannot see (clipping, focus rings, the service worker, the
  badge) gets an end-to-end test in `e2e/`.

## Git and releases

- Work on `dev`, open a pull request into `main`. Do not push to `main` directly.
- Conventional Commits, checked by commitlint. Commit body lines up to 100 characters.
- semantic-release runs on `main` after CI passes. It tags the version, updates `CHANGELOG.md` and the manifest,
  and attaches the zip. Only `feat`, `fix`, `perf`, `refactor`, `style` and `chore(deps)` trigger a release.
- Dependency updates come from Dependabot, grouped weekly. The maintainer reviews and merges them by hand, never automatically: a compromised dependency must not reach the extension without a human looking at it.
  Major updates and behaviour changes wait for manual review.
- Do not commit `.env` files, credentials, `.claude/settings.local.json` or `dev-assets/`.

## Security

- Report vulnerabilities through `SECURITY.md`. Do not open public issues for them.
- Pull requests that add or update a dependency with a known vulnerability fail the Dependency review check. CodeQL
  and Semgrep scan the code. Do not weaken or skip these checks to get a pull request through.
- Do not add remote scripts, analytics or third-party network calls. Permissions stay minimal and documented in
  `README.md`, and `PRIVACY.md` must match what the code does.
