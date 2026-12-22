# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Web developers, QA engineers and security testers who debug or review authentication on sites they build, test or
assess. They work in the moment: they open the popup to see and copy a token, or the DevTools panel to decode one.

## Product Purpose

JWT Radar is a Chrome extension (Manifest V3). It finds JSON Web Tokens that a site uses (in `Authorization`
headers, `localStorage`, `sessionStorage` and JS-readable cookies), lets the user copy them, and decodes them in a
DevTools panel. Single purpose: find, copy and decode JWTs on sites the user has allowed. Nothing else. Success is a
fast, trustworthy token workflow that the user never has to worry about.

## Positioning

Consent-first and private by construction. It reads only sites the user explicitly allows, and nothing is granted at
install. Tokens live only in `chrome.storage.session`. There are no network calls, no analytics and no remote code.
Optional clipboard auto-clear removes a copied token after a delay (best effort).

## Operating Context

Chrome 120 or newer, used next to a site under test. Surfaces: toolbar popup, Settings (options) page, DevTools panel
and a Quick Copy shortcut (Option Shift J on macOS, Alt Shift J elsewhere). Shortcuts are assigned in Chrome, not in
the extension. Distributed through the Chrome Web Store; releases by semantic-release from GitHub.

## Capabilities and Constraints

- Detects per allowed site; sites can be paused or revoked. Tokens are per tab and cleared on tab close or revoke.
- Runtime dependencies: `temporal-polyfill` and Preact (Preact only for popup, Settings and DevTools panel). Service
  worker, content scripts, offscreen document and `lib/` stay framework-free.
- Never write tokens to disk, logs or the network. Tests use synthetic JWTs only.
- Permissions stay minimal and documented in `README.md`; `PRIVACY.md` must match the code.
- UI dimensions, colours, typography, spacing and state definitions live only in `docs/ui-spec.md` and the tokens in
  `src/ui/theme.css`. Popup, Settings and DevTools panel are one product.

## Brand Commitments

Name "JWT Radar". Existing logo and radar motif (`src/ui/logo.tsx`, `src/ui/token-radar.tsx`). Visual system is
already documented in `docs/ui-spec.md` (pill-based controls, `--radius-*` and `--duration-*` tokens). Voice is plain
English, no em or en dashes.

## Evidence on Hand

Store listing assets in `docs/chrome-web-store/`, website sources in `docs/website/`, `PRIVACY.md`, `README.md`,
`CHANGELOG.md`. No testimonials or usage numbers exist; do not invent any.

## Product Principles

1. Consent before access: nothing is read until the user allows the site.
2. Tokens are sensitive: never persist, log or transmit them; say plainly what clipboard cleanup can and cannot do.
3. Single purpose: find, copy, decode. Resist features outside it.
4. One product across popup, Settings and DevTools panel; fix issues in shared components and tokens.
5. Report only what was verified; manual checks are labelled manual.

## Accessibility & Inclusion

Match what the repo establishes: light and dark themes, reduced-motion support, colorblind-safe palette (see
`src/ui/colorblind.spec.ts`), visible focus rings, and full keyboard use. No stricter external standard was
specified.
