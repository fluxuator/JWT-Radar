# Contributing to JWT Radar

Thank you for helping. JWT Radar is source available: you can read the code, build it and send pull requests. It is
not open source, and the [LICENSE](LICENSE) does not allow republishing it, for example in the Chrome Web Store.

## Before you start

- A bug or an idea: open an issue first, so we agree on the direction before you write code.
  Use [the issue form](https://github.com/fluxuator/JWT-Radar/issues/new/choose).
- A security problem: do not open an issue. Follow [SECURITY.md](SECURITY.md).
- Never paste a real token, a cookie or a private address in an issue, a pull request or a test.
  Tests use synthetic tokens only.

## Setup

```bash
pnpm install
pnpm build          # build the extension into dist/
pnpm test           # Vitest
pnpm lint           # ESLint
pnpm check-types    # TypeScript
pnpm format:check   # Prettier
```

Load `dist/` as an unpacked extension from `chrome://extensions` (Developer mode).

## Pull requests

- Branch from `main` and open the pull request into `main`.
- Keep a pull request to one change. Add or update the spec next to the code (`*.spec.ts`, `*.spec.tsx`).
- Every behaviour change needs a test that fails without the change. A pull request without one is not merged.
- Run lint, types, tests and the format check before you push. CI runs the same.
- The pull request title is a Conventional Commit, for example `fix: ...` or `feat: ...`. It becomes the line in
  the changelog, so write it for users.
- UI changes follow `docs/ui-spec.md`. Check light and dark themes, and say what you did not verify.
- Do not add dependencies, remote code, analytics or network calls without discussing it in an issue first.
  Tokens stay in `chrome.storage.session` and never reach the disk, the logs or the network.
- Code style is in [AGENTS.md](AGENTS.md): single quotes, no semicolons, 120-character lines, kebab-case file names.

## License of your contribution

By sending a contribution you agree to the Contributions section of the [LICENSE](LICENSE): you keep your
copyright, and you give the author the right to use your contribution as part of JWT Radar.
