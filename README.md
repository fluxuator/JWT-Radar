[![Stand With Ukraine](https://raw.githubusercontent.com/vshymanskyy/StandWithUkraine/main/banner-direct-single.svg)](https://stand-with-ukraine.pp.ua)

# JWT Radar

[![CI](https://github.com/fluxuator/JWT-Radar/actions/workflows/ci.yml/badge.svg)](https://github.com/fluxuator/JWT-Radar/actions/workflows/ci.yml)
[![codecov](https://codecov.io/github/fluxuator/JWT-Radar/graph/badge.svg?token=QTMZUJ2LSL)](https://codecov.io/github/fluxuator/JWT-Radar)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/fluxuator/JWT-Radar/badge)](https://securityscorecards.dev/viewer/?uri=github.com/fluxuator/JWT-Radar)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/18422/badge)](https://www.bestpractices.dev/projects/18422)
[![Chrome Web Store version](https://img.shields.io/chrome-web-store/v/nkebohofkgdaknjhkodhepccomfbhima)](https://chromewebstore.google.com/detail/nkebohofkgdaknjhkodhepccomfbhima)
[![Stand With Ukraine](https://raw.githubusercontent.com/vshymanskyy/StandWithUkraine/main/badges/StandWithUkraine.svg)](https://stand-with-ukraine.pp.ua)

Detect, copy and inspect JWT tokens used by the websites you allow.

JWT Radar is a Chrome extension (Manifest V3). It watches only the sites you explicitly allow, finds JSON Web
Tokens in their requests and page storage, and lets you copy them or decode them in a DevTools panel.

## Single purpose

Find, copy and decode JWTs on sites the user has allowed. Nothing else.

## Keyboard shortcuts

| Command               | Default on macOS       | Default on Windows and Linux | What it does                                                                                                 |
| --------------------- | ---------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Quick Copy            | ⌥ ⇧ J (Option Shift J) | Alt Shift J                  | Copies the single detected token and shows a short message on the page. Several or no tokens open the popup. |
| Open popup            | Not assigned           | Not assigned                 | Opens the popup. The toolbar icon does the same.                                                             |
| Clear detected tokens | Not assigned           | Not assigned                 | Removes detected tokens from memory. A pending clipboard cleanup is kept.                                    |
| Clear copied token    | Not assigned           | Not assigned                 | Clears the clipboard only if it still holds the token JWT Radar copied, then resets its countdown.           |

Assign or change shortcuts in Chrome: open `chrome://extensions/shortcuts`, or use the "Configure shortcuts" link in the
settings page. JWT Radar does not offer its own editor. The settings page reads the assigned shortcuts from Chrome, so a
shortcut changed there shows up when the settings page regains focus. Chrome does not report conflicts with other
extensions; a shortcut that Chrome could not assign shows as "Not assigned".

Shortcuts work on pages where JWT Radar can act. They do not run on `chrome://` pages or in the Chrome Web Store.

## Permissions and why they are needed

| Permission                        | Why it is needed                                                                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `activeTab`                       | Gives access to the URL of the tab only after the user clicks the toolbar icon, so the popup can show the current site and offer to allow it. Nothing runs in the background from this permission.                                   |
| `storage`                         | Keeps tokens for the current tab in `chrome.storage.session` and stores preferences and allowed sites in `chrome.storage.local`.                                                                                                     |
| `webRequest`                      | Reads the `Authorization` header of requests made by allowed sites. Only reads headers, never changes requests.                                                                                                                      |
| `scripting`                       | Runs the reader on allowed sites and copies a token to the clipboard after the user clicks.                                                                                                                                          |
| `alarms`                          | Wakes the background worker when a clipboard cleanup is due. Used only after the user has turned auto-clear on.                                                                                                                      |
| `offscreen`                       | Hosts the clipboard read and write for cleanup, because the service worker has no clipboard access.                                                                                                                                  |
| `clipboardRead`, `clipboardWrite` | Optional, requested together and only when the user turns on auto-clear. Let JWT Radar check whether the clipboard still holds the copied token before replacing it. Without them, nothing is read from or written to the clipboard. |
| Optional host access              | Requested per site when the user allows it. Nothing is granted at install time.                                                                                                                                                      |

JWT Radar does not send data anywhere. See [PRIVACY.md](PRIVACY.md).

Clipboard cleanup is best effort. It replaces a copied token with a single space after the chosen delay, but only if the clipboard still holds that token. It cannot remove the token from clipboard history, clipboard managers, other apps or synced clipboards, and it does not run while Chrome is closed or the device is asleep.

## Supported browsers

Chrome 120 or newer. Automated checks were run on Chrome for Testing 159 only.

## Development

Shared components, settings controls and site pattern code come from
[`@fluxuator/plugwright`](https://github.com/fluxuator/plugwright). Change them there, not in this repository.

```bash
pnpm install
pnpm build          # build the extension into dist/
pnpm build:dev      # same, with a build number added to the version (see below)
pnpm test           # Vitest unit tests
pnpm lint           # ESLint
pnpm check-types    # TypeScript
pnpm package        # build and zip into release/ for upload
```

Load `dist/` as an unpacked extension from `chrome://extensions` (Developer mode).

### Telling local builds apart

`pnpm build` writes the version from `package.json`, for example `1.2.1`, so two builds look the same in
Settings, in the popup and in `chrome://extensions`. For manual testing use `pnpm build:dev`. It writes
`<version>.<n>`, for example `1.2.1.3`, where `n` goes up by one on every build. Chrome allows up to four
dot-separated numbers, so this is a valid version. The counter lives in `.dev-build-number`, which Git ignores, and
starts again at 1 in a fresh clone. The committed manifest never changes, and release builds do not use it.
To pick a number yourself, run `EXTENSION_VERSION=1.2.1.9 pnpm build`.

## Commits and releases

Commits follow Conventional Commits, checked by commitlint. Pushing to `main` runs CI and, when a release is due,
semantic-release tags the version, updates `CHANGELOG.md` and the manifest, and attaches the zip to a GitHub release.
Dependency updates from Dependabot are grouped weekly. Patch updates of dev dependencies merge on their own once CI
passes. All other updates are merged by hand after review.

### Releasing a version

1. Write the pull request title for users. A `fix` or `feat` commit title on `main` becomes one line in
   `CHANGELOG.md` and in "What's new" on the website. `chore`, `ci`, `docs` and `test` commits appear in neither and
   do not start a release.
2. Merge the pull request into `main`. Use "Squash and merge" when the branch has commits that should not appear in
   the changelog: the squashed commit takes the pull request title.
3. The Release workflow runs CI, then semantic-release picks the version (`fix` gives a patch, `feat` a minor),
   updates `CHANGELOG.md` and the manifest, tags the version and creates the GitHub release with the zip.
4. Upload to the Chrome Web Store by hand: Actions, Store publish, Run workflow from `main`, and type the release
   version. It uploads the zip of that release and never submits it for review: submit in the dashboard once the
   listing is ready. The run waits for approval in the `chrome-web-store` environment. The steps are shared actions
   in [plugwright](https://github.com/fluxuator/plugwright/tree/main/actions).
5. Nothing else to do. The Publish docs workflow checks the live store version twice an hour and publishes that
   version's changelog to "What's new" on the website, so the website follows store review, not the GitHub release.

### Changelog text for the store description

The website's "What's new" is generated by the workflows above. The Chrome Web Store has no "What's new" field, so its
description carries the changes by hand. The Store publish workflow builds that text for you:

- Every pull request has a "Store notes" section (see `.github/pull_request_template.md`): one bullet per change a
  user can see, or "none". The Store publish action collects these bullets from the pull requests since the version
  that is live in the store (read from the public listing) up to the tag being uploaded.
- A pull request without a Store notes section falls back to its commit title (`feat`, `fix` and `perf` only).
- The text appears in the run summary of Store publish ("Text for the store listing") and as the `whats-new` artifact.
  It never blocks the upload. Paste it into the store description and read it first.
- By hand, from the root of this repository with a plugwright checkout next to it. The text is written to
  `release/store-assets/whats-new.txt` (git-ignored) and printed. It stays within 1500 characters by default and links
  to the full changelog.

  ```bash
  CHANGELOG_URL=https://www.shkodiak.com/jwt-radar/changelog \
    node ../plugwright/actions/store-publish/whats-new.ts <live version> [maxChars=1500] [toRef=origin/main]
  ```

## How JWT Radar finds tokens

JWT Radar reads only sites you have allowed. It looks in three places:

1. **Request headers.** The service worker (`src/background/index.ts`) checks `Authorization: Bearer` headers on
   requests sent by allowed pages.
2. **Page storage.** A content script (`src/content/index.ts`) reads `localStorage`, `sessionStorage` and cookies of
   allowed pages. It sends only values that look like JWTs (they start with `eyJ` and have three dot-separated
   parts, see `src/lib/candidates.ts`) to the service worker.
3. **Validation.** The service worker checks every value with `parseJwt` (`src/lib/jwt.ts`) before keeping it.
   Tokens are kept in `chrome.storage.session` only, and they are dropped when the tab changes origin or closes.

A page that was already open when you allowed its site has to be reloaded once before request headers are read. Until
then the toolbar icon shows a reload mark (`↻`), and the popup says so. The very first site you allow also restarts the
extension once, because Chrome does not deliver request headers to a service worker that started without any site
access. The popup closes when Chrome shows its permission prompt, so it opens again on its own after every site you
allow from the popup (Chrome 127 or newer).

Nothing is sent to a server. You can check this in the code.

## Security

See [SECURITY.md](SECURITY.md) for how to report a vulnerability.

## License

JWT Radar is free to use, and the source code is available to read and build. It is source available, not open
source: copying and republishing it, for example in an extension store, needs written permission. Copyright (c) 2026
Andrii Shkodiak, all rights reserved. See [LICENSE](LICENSE). Contributions are welcome, see
[CONTRIBUTING.md](CONTRIBUTING.md). Third-party components and icons in the extension keep their own licenses, listed
in [THIRD-PARTY-NOTICES.txt](public/THIRD-PARTY-NOTICES.txt).

---

<p align="center">If you find JWT Radar useful, consider buying me a cup of coffee.</p>

<p align="center">
  <a href="https://ko-fi.com/fluxuator">
    <img src="https://img.shields.io/badge/Buy%20me%20a%20coffee-334155?style=flat&logo=kofi&logoColor=white" height="28" alt="Buy me a coffee on Ko-fi" />
  </a>
</p>
