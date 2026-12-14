# Pages to publish on shkodiak.com

The Chrome Web Store needs public URLs. The source repository is private, so these pages live on the website.
Checked on 2026-12-14 without authentication:

| Page                                                  | Source in this repository | Status                |
| ----------------------------------------------------- | ------------------------- | --------------------- |
| https://www.shkodiak.com/jwt-radar/privacy            | `PRIVACY.md`              | 200, public           |
| https://www.shkodiak.com/jwt-radar/support            | `docs/website/support.md` | 200, public           |
| https://www.shkodiak.com/jwt-radar/                   | `docs/website/product.md` | 200, public           |
| https://www.shkodiak.com/                             | existing site             | 200, public           |
| https://www.shkodiak.com/jwt-radar/demo/              | in the website repository | 200, public           |
| https://www.shkodiak.com/imprint (contact, Impressum) | in the website repository | 200, public           |
| https://ko-fi.com/fluxuator                           | external                  | 200, public (browser) |

## Publishing the documentation

The `Publish docs` workflow (`.github/workflows/publish-docs.yml`) copies the public documents to the website
repository. Edit the documents here so the next run picks up the changes.

The workflow reads the version displayed on the public Chrome Web Store listing and publishes the changelog from
that version's Git tag. It checks after a successful GitHub release and twice an hour so store review can finish
independently. If the listing cannot be verified or the matching tag is missing, the workflow keeps the existing
website changelog and still publishes privacy and support updates.

### Allowlist

The workflow copies only the files below. To publish another document, add it to the `allowlist` array in the workflow.

| Source in this repository                        | File in the destination directory |
| ------------------------------------------------ | --------------------------------- |
| `PRIVACY.md`                                     | `privacy.md`                      |
| `docs/website/support.md`                        | `support.md`                      |
| `CHANGELOG.md` from the live store version's tag | `changelog.md`                    |
| Live Chrome Web Store version (generated)        | `version.json`                    |

The workflow fails if an allowlisted file is missing or contains an HTML comment. It never publishes security
reporting instructions: they stay in `SECURITY.md`.

### Destination contract

- Repository: `fluxuator/fluxuator.github.io-source`, branch `main` (the source of the site, not the Pages output).
- Directory: `src/jwt-radar/docs/`. It belongs to the workflow. Do not put anything else there, do not edit it by hand.
- Files: `privacy.md`, `support.md`, `changelog.md`, `version.json` (`{"version", "checkedAt"}`, written only
  after the store listing confirmed the version), GitHub-flavoured Markdown, UTF-8, LF line endings, unchanged
  from the source except for private GitHub links and commit hashes removed from the changelog.
- Commits: `docs(jwt-radar): publish JWT Radar documentation`, made by `jwt-radar-docs-publisher`. A commit is made
  only when the content changed. Pushes are never forced.
- Deploy: the push to `main` starts the existing `Production CI/CD` workflow of the website, which builds and deploys.
  The documentation workflow has no deploy pipeline of its own.

### Integration in the website project (one time, in the website repository)

1. Render the files as pages. They are plain Markdown, so import them as text and render them with the site's own
   Markdown or layout component, for example `import privacy from './docs/privacy.md?raw'` in `src/jwt-radar/`.
2. Add the routes `/jwt-radar/privacy`, `/jwt-radar/support` and `/jwt-radar/` (the product page, not published by
   this workflow). Keep the existing `/jwt-radar/demo/` page as it is.
3. Add `src/jwt-radar/docs/` to the website's `.prettierignore` (and ESLint ignores if they apply), because the
   website's `pnpm format:check` runs before every deploy and would reject files formatted by another repository.
4. Check that `/jwt-radar/privacy` and `/jwt-radar/support` answer 200 without login, then continue with the steps
   below.

### One-time token and secret setup

1. On GitHub, open Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token.
2. Resource owner: `fluxuator`. Repository access: only `fluxuator/fluxuator.github.io-source`. Permission:
   Contents, Read and write. Nothing else. Set an expiry and note the renewal date.
3. In `fluxuator/jwt-radar`, open Settings, Secrets and variables, Actions, New repository secret. Name:
   `WEBSITE_PUBLISH_TOKEN`. Value: the token.
4. If the website's `main` branch is protected, the token's owner must be allowed to push to it directly.
5. Run the workflow once from the Actions tab (Publish docs, Run workflow) and check that the website repository got
   the commit and that its Production CI/CD run succeeded.

The token is read only from the secret. The workflow does not print it and writes it to no file in the published
content. When the token expires or loses access, the run fails with an error naming the secret.

## Steps before the store submission

1. Publish the three pages as described above.
2. Request each URL without logging in and confirm HTTP 200.
3. `privacyPolicy` in `src/lib/links.ts` is set to the policy page (done in 1.0.1). A link set to `null` is hidden
   instead of shown broken.
4. Use the same URLs in the Chrome Web Store fields (privacy policy, homepage, support) in
   `docs/chrome-web-store/submission.txt`.
5. Only then submit.
