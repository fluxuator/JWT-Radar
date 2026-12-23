# Architecture

JWT Radar is a Manifest V3 Chrome extension that detects, copies, and inspects JWT tokens on websites the user explicitly allows. The extension decodes tokens in the browser only. It sends no telemetry or network calls.

## Design principles

- **Preact for UI** — popup, Options page, DevTools panel. No React.
- **Service-worker-first** — all logic lives in `src/background/`. UI is a thin view layer.
- **Local-only data** — tokens stay in `chrome.storage.session`. Never disk, never network.
- **Explicit contracts** — every module declares typed inputs and outputs. No implicit state.
- **Minimal dependencies** — only `preact` and `temporal-polyfill`. No router, no state manager.

## Module structure

```
src/
├── background/        # Service worker logic (6 modules)
│   ├── index.ts       # Composition root: wires Chrome events to modules
│   ├── clipboard.ts   # Clipboard cleanup via offscreen document
│   ├── icon.ts        # Toolbar icon drawing (state → redraw)
│   ├── quick-copy.ts  # Keyboard shortcut Quick Copy
│   ├── reconcile.ts   # Content script sync on grant changes
│   ├── recorder.ts    # Token intake from webRequest headers and content script
│   ├── restart.ts       # Service worker restart handling
│   ├── session.ts     # Per-tab token storage in chrome.storage.session
│   ├── tab-lifecycle.ts # Tab open/close/update
│   ├── tab-tokens.ts  # Popup/devTools token queries (read-only)
│   └── access.ts      # Grant checking (chrome.permissions.contains)
├── lib/             # Pure logic, no browser APIs (28 modules)
│   ├── jwt.ts         # JWT parsing and validation
│   ├── token-store.ts # In-memory token storage per tab
│   ├── prefs.ts       # User preferences (chrome.storage.local)
│   ├── match-pattern.ts # Host pattern parsing and containment
│   ├── clipboard-cleanup.ts # Fingerprinting and expiry logic
│   ├── claims-diff.ts # Claim change detection for DevTools
│   ├── icon-state.ts  # Toolbar state computation from tokens + prefs
│   └── ...            # Remaining domain logic (origin, retention, etc.)
├── ui/              # Shared UI primitives (20 components)
│   ├── icons.ts       # Icon geometry data (hand-crafted SVG paths)
│   ├── icon.tsx       # Icon renderer (draws shapes from data)
│   ├── buttons.tsx    # Button primitives for popup
│   ├── token-radar.tsx # Radar animation component
│   └── ...            # Remaining UI components
├── popup/           # Popup (3 components + app)
├── options/         # Settings page (5 cards + controls)
├── panel/           # DevTools panel (inspector + empty state)
├── content/         # Content script for page storage reading
└── offscreen/       # Offscreen document for clipboard access
```

## Responsibility boundaries

| Layer             | Owns                                                               | Forbidden from                 |
| ----------------- | ------------------------------------------------------------------ | ------------------------------ |
| `src/background/` | All business logic, Chrome API calls, service worker lifecycle     | UI components                  |
| `src/lib/`        | Pure computation (JWT parsing, pattern matching, state transforms) | Browser APIs and other modules |
| `src/ui/`         | Shared primitives only (icons, buttons, radar)                     | Domain logic or business rules |
| `src/popup/`      | Popup composition + token list rendering                           | Background module internals    |
| `src/options/`    | Settings page composition                                          | Background module internals    |
| `src/panel/`      | DevTools panel composition                                         | Background module internals    |

## Execution contexts

| Context        | Entry point                                        | Imports                     | Can access UI? |
| -------------- | -------------------------------------------------- | --------------------------- | -------------- |
| Service worker | `src/background/index.ts`                          | All background modules, lib | No             |
| Content script | `src/content/index.ts`                             | None (self-contained)       | No             |
| Popup          | `src/entrypoints/popup/index.html` → popup.tsx     | React + UI primitives       | Yes            |
| Options        | `src/entrypoints/options/index.html` → options.tsx | React + UI primitives       | Yes            |
| DevTools panel | `src/entrypoints/panel/index.html` → panel.tsx     | React + UI primitives       | Yes            |
| Offscreen      | `src/entrypoints/offscreen/index.html`             | None (self-contained)       | No             |

## Communication model

```
content script ──→ background (webRequest headers, storage messages)
popup/devTools ←─── background (chrome.storage.session + runtime messages)
options     ←────── background (prefs from chrome.storage.local)
```

All messages have typed schemas. The service worker is the single source of truth for state. UI reads from `chrome.storage.session` and `chrome.storage.local`. No direct DOM-to-DOM communication exists between extension pages.

## Token lifecycle

```
1. webRequest/onBeforeSendHeaders → detect JWT in Authorization header
2. Offscreen reads clipboard → verify token is still there
3. Store in chrome.storage.session (per-tab)
4. UI reads from session storage, displays tokens
5. On expiry/clipboard-change: mark as expired
6. User action removes token → update session storage
```

## Security boundaries

- **Tokens stay local** — `chrome.storage.session` only. No disk persistence, no network.
- **No cross-site leakage** — the host allowlist controls every webRequest. The extension discards tokens from unauthorized hosts.
- **Clipboard is optional** — clipboard permissions request at runtime. The extension runs without them in read-only mode.

## Dependencies

- `preact` 11.x — UI only (popup, options, panel)
- `temporal-polyfill` — dates everywhere, no native `Date` in tests

No router, no state manager, no build-time transform. The service worker is plain TypeScript with MV3 APIs. The UI uses Preact for React-like JSX.
