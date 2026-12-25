# End-to-end tests

These tests run the built extension in a real Chromium, against a small test site. They cover what unit tests cannot
see: the service worker, the content script, the toolbar badge, the popup talking to the real background, and
geometry such as focus rings and the pinned expired-tokens toggle.

```bash
pnpm build:dev      # the tests use dist/
pnpm test:e2e       # headless, nothing opens on the desktop
pnpm e2e:report     # the HTML report, with every screenshot
pnpm e2e:site       # the test site alone on http://localhost:4300, to try the extension by hand
```

Screenshots of every state and display mode (light, dark, and both with reduced motion) are written to
`coverage/screenshots/<mode>/` and attached to the report. CI uploads the report and the screenshots as the `e2e-report`
artifact.

## Layout

- `site/`: the test site. `jwt.ts` makes synthetic tokens (3 active, 2 expired, none real). `server.ts` serves one page
  that keeps them in a request header, localStorage, sessionStorage and a cookie. It answers on `localhost` (allowed)
  and `127.0.0.1` (not allowed).
- `extension.ts`: copies `dist/` to `coverage/.extension/` and grants `localhost` in that copy's manifest.
- `fixtures.ts`: launches Chromium with the extension, starts the sites, and opens the popup as a page.
- `behaviour.e2e.ts`: assertions. `screens.e2e.ts`: the screenshot walk in every mode.

## What is replaced, and what is not covered

- The permission prompt for a website cannot be answered by a script, so the test copy of the manifest grants
  `localhost` up front. The "Allow this site" flow itself is not covered, only its result.
- A real popup is anchored to the toolbar. Here it opens as a page, and the one thing replaced is the active-tab lookup,
  which answers with the site's tab. Messages, storage and rendering are the real code.
- Clipboard cleanup after the timeout is not waited for (the shortest timeout is 30 seconds).
- The DevTools panel needs an inspected window and is not covered.

## Coverage

`E2E_COVERAGE=1 pnpm build` adds source maps (release builds have none). Then `E2E_COVERAGE=1 pnpm test:e2e` records
Chromium's V8 coverage of the popup, Settings, the content script and the service worker, and `pnpm e2e:coverage`
writes `coverage/e2e/` (an HTML report and `lcov.info`). CI sends the lcov file to Codecov with the flag `e2e`, and the
unit tests with the flag `unit`, so Codecov shows both and their union.

The service worker is already running when the coverage tool can attach, so its first start is not seen. The unit
tests cover that startup code, and the union counts it. A worker that Chrome stops while idle during a test is not
followed.
