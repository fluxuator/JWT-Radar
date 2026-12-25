# AGENTS.md

Shared instructions for AI coding agents that work on JWT Radar. Claude Code reads this file through `CLAUDE.md`.
Other agents read it directly.

JWT Radar is a Chrome extension (Manifest V3). It finds JWTs that sites use, but only on sites the user explicitly
allows. It copies the JWTs, and it decodes them in a DevTools panel.

## Commands

- `pnpm build`: release-style build into `dist/`. Do not use it to test in Chrome
- `pnpm build:dev`: one development build into `dist/`, numbered `<version>.<n>`. Use this for every build meant for loading or checking in Chrome. Check the `.<n>` suffix in `dist/manifest.json`
- `pnpm dev`: opens a browser with a development build and reloads it on every save. It writes to `dist/` too
- `pnpm test`: Vitest. Specs sit next to the code as `*.spec.ts` or `*.spec.tsx`
- `pnpm test:visual`: geometry rules (focus outlines, popovers) in headless Chromium, specs in `src/visual/`
- `pnpm test:e2e`: the built extension in a real Chromium against a test site (needs `dist/`, so run `pnpm build:dev` first), in `e2e/`. Writes screenshots of every state and mode to `coverage/screenshots/`. See `e2e/README.md`
- `pnpm lint` / `pnpm lint:fix`: ESLint with `@fluxuator/eslint-config`
- `pnpm check-types`: TypeScript check
- `pnpm format:check`: Prettier check (CI runs it, so run it before pushing)
- `pnpm package`: build and zip the extension into `release/`

## UI changes

The popup, Settings and DevTools panel are one product. Before any UI change, follow the "UI consistency rules" and
"Popup and DevTools UI" sections of `docs/ui-spec.md`. The spec is the only place for dimensions, colours,
typography, spacing and state definitions.

- Reuse shared components and design tokens. Do not duplicate a component for another screen.
- Shared components, settings controls, site pattern code and test fakes come from the maintainer's library
  `@fluxuator/plugwright` (`/ui`, `/settings`, `/lib`, `/testing`). Look there before you write a new one. Fix a shared
  part in the `plugwright` repository, release it and update the version here. Do not copy it back into `src/`.
- Form fields, focus rings, validation messages and disabled states follow the "Form controls, focus and validation"
  section of `docs/ui-spec.md`. Fix them in the shared component or token, never with a page-level override.
- Corner radii come from the `--radius-*` tokens in `src/ui/theme.css`. `docs/ui-spec.md` documents them under
  "Corner radius". A component never writes a px radius. The system is pill-based. Single-line controls use
  `--radius-control` (a pill). Icon-only buttons use `--radius-icon` (a circle). Multiline or content containers
  use a soft rectangle (12px or 16px). New components follow this. Do not add a rectangular control radius.
- Interaction (hover, pressed, focus, transitions) follows the "Interaction" section of `docs/ui-spec.md`. Only the
  circular radar actions of the Popup lift and scale. Ordinary controls change colour only. Use the `--duration-*`
  and `--ease-interact` tokens. Never write a literal duration.
- Keep previously approved design and interaction decisions. Do not reintroduce removed elements.
- Check every affected screen and state for regressions, in light and dark themes.
- Do not make isolated visual fixes that create inconsistencies elsewhere.
- Report intentional deviations and anything not visually verified. Do not claim visual verification without it.

## Language and tooling

- TypeScript first. Use it for source, specs, configs and scripts in two cases. Case 1: the tool loads TypeScript
  itself. Case 2: Node 24+ runs it through type stripping (scripts in `scripts/` run this way with plain `node`).
- Use JavaScript (`.mjs`) only where the tool cannot load TypeScript without an extra loader. Example:
  `eslint.config.mjs`. Release config is `.releaserc.json`, which is static JSON with schema support.
- A small, widely used dev dependency such as `tsx` is acceptable when it makes a TypeScript config or script
  work. Do not add a dependency just to load one config.
- Use pnpm. Install only package versions that are at least 7 days old (`minimumReleaseAge` in
  `pnpm-workspace.yaml`). The one exception is `@fluxuator/eslint-config`. The maintainer owns it and exempted it in
  `minimumReleaseAgeExclude`.

## Conventions

- Single quotes, 120-character lines, no semicolons (ESLint and Prettier enforce it).
- No em dashes or en dashes anywhere: code, comments, docs, commits, PR text. Use a hyphen, comma, colon or
  parentheses.
- Component props are a named `interface` or `type`, never an inline object type. Type `children` with
  `PropsWithChildren<Props>` from `preact/compat`. Do not write a copy of it.
- File and directory names are kebab-case, components and hooks included: `options-page.tsx` exports `OptionsPage`,
  `use-cleanup-countdown.ts` exports `useCleanupCountdown`. Identifiers keep their usual case (PascalCase for
  components and types, camelCase for functions, hooks and variables). Middle extensions stay: `.spec`, `.test`,
  `.config`, `.d`. `eslint-plugin-check-file` enforces this as an error for `src/` and `scripts/` (`pnpm lint`, also
  run by CI). Names that other tools or conventions require are exempt and not linted: `README.md`, `AGENTS.md`,
  `CLAUDE.md`, `CHANGELOG.md`, `LICENSE`, `PRIVACY.md`, `SECURITY.md`, `.claude/skills/*/SKILL.md` and dotfiles.
- Dates through `temporal-polyfill`, never native `Date`.
- Runtime dependencies are `@fluxuator/plugwright`, `temporal-polyfill` and Preact (`preact`). Preact is only for the
  popup, Settings and DevTools panel pages. Import hooks from `preact/hooks` and keep to Preact core. From
  `preact/compat` import only types (for example `PropsWithChildren`), never a runtime value: a type adds nothing to the
  build. The service worker, content scripts, offscreen document and `lib/` stay framework-free and import no Preact.
  No remote code, no analytics, no network calls for tokens.
- Tokens live only in `chrome.storage.session`. Never write them to disk, logs or the network.
- Tests use synthetic JWTs only. Never put real tokens or production credentials in tests or fixtures.
- Specs sit next to the code (`*.spec.ts`, `*.spec.tsx` for Preact). Shared test helpers go in `src/testing/`.
- Tests are a must-have. Every behaviour change ships with a test that fails without the change.
- A gap found later is code that no spec reaches, for example the wiring inside `src/background/index.ts`. Close
  the gap with a test before a release. Do not only note it.
- If code is hard to test, move the logic into a module that tests can reach (see `restart.ts`). Keep the entry file
  thin.
- Do not release or merge with a known untested behaviour.
- Report a check that only a person did by hand as manual. Never report it as covered.
- Add an end-to-end test in `e2e/` for what jsdom cannot see: clipping, focus rings, the service worker and the
  badge.

## Git and releases

- Work on a short-lived branch cut from `main` (`feat/...`, `fix/...`, `test/...`), open a pull request into `main`
  and remove the branch after the merge. Do not push to `main` directly.
- Conventional Commits, checked by commitlint. Commit body lines up to 100 characters.
- semantic-release runs on `main` after CI passes. It tags the version, updates `CHANGELOG.md` and the manifest,
  and attaches the zip. Only `feat`, `fix`, `perf`, `refactor`, `style` and `chore(deps)` trigger a release.
- Every pull request fills the "Store notes" section of the template: one plain bullet per change a user can see, or
  `none`. The Store publish workflow turns these lines into the "what's new" text for the store listing.
- Dependency updates come from Dependabot, grouped weekly. Only patch updates of dev dependencies merge on their own, after CI passes
  (`.github/workflows/dependabot-auto-merge.yml`). The maintainer reviews and merges every other update by hand: a
  compromised dependency must not reach the extension without a human looking at it. Major updates and behaviour changes wait for manual review.
- Do not commit `.env` files, credentials, `.claude/settings.local.json` or `dev-assets/`.

## Security

- Report vulnerabilities through `SECURITY.md`. Do not open public issues for them.
- Pull requests that add or update a dependency with a known vulnerability fail the Dependency review check. CodeQL
  and Semgrep scan the code. Do not weaken or skip these checks to get a pull request through.
- Do not add remote scripts, analytics or third-party network calls. Permissions stay minimal and documented in
  `README.md`, and `PRIVACY.md` must match what the code does.
