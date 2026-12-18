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
`e2e/screenshots/<mode>/` and attached to the report. CI uploads the report and the screenshots as the `e2e-report`
artifact.

## Layout

- `site/`: the test site. `jwt.ts` makes synthetic tokens (3 active, 2 expired, none real). `server.ts` serves one page
  that keeps them in a request header, localStorage, sessionStorage and a cookie. It answers on `localhost` (allowed)
  and `127.0.0.1` (not allowed).
- `extension.ts`: copies `dist/` to `e2e/.extension/` and grants `localhost` in that copy's manifest.
- `fixtures.ts`: launches Chromium with the extension, starts the sites, and opens the popup as a page.
- `behaviour.e2e.ts`: assertions. `screens.e2e.ts`: the screenshot walk in every mode.

## What is replaced, and what is not covered

- The permission prompt for a website cannot be answered by a script, so the test copy of the manifest grants
  `localhost` up front. The "Allow this site" flow itself is not covered, only its result.
- A real popup is anchored to the toolbar. Here it opens as a page, and the one thing replaced is the active-tab lookup,
  which answers with the site's tab. Messages, storage and rendering are the real code.
- Clipboard cleanup after the timeout is not waited for (the shortest timeout is 30 seconds).
- The DevTools panel needs an inspected window and is not covered.
