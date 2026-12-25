# JWT Radar

Detect. Copy. Inspect. A free Chrome extension for developers.

Stop searching browser storage and network requests every time you need a JWT. JWT Radar lists the tokens it finds in the toolbar popup and in DevTools.

## Key Features

- Detection of JWTs in Authorization headers, page storage (localStorage and sessionStorage) and cookies, on allowed websites only.
- Toolbar icon opens a popup with all detected tokens. Press the copy button on a token card to copy it.
- Quick Copy with a keyboard shortcut: copies the token when exactly one is detected, otherwise opens the popup.
- Optional clipboard auto-clear after a delay you choose (30 seconds to 5 minutes). Best effort: it clears only if the copied token is still on the clipboard.
- Human-readable token expiration indicators.
- Dedicated DevTools panel with decoded headers, payloads, claims and readable timestamps.
- Website-specific permissions, with pause scanning and revoke.
- Light, dark and system appearance modes.

## Privacy By Design

- All token processing happens locally in your browser.
- Only websites you explicitly allow are scanned. Nothing is granted at installation.
- Tokens are kept in browser memory (session storage), not on disk.
- No external servers. No analytics, tracking or telemetry.
- No account or registration required.

## Built For Developers

JWT Radar is designed for software engineers, QA engineers and anyone working with JWT-based authentication, REST APIs and web applications.

JWT Radar is free. Support is voluntary.

Note: decoding a JWT does not verify its signature or authenticity. JWT Radar never claims a token is valid.

## Links

- Demo with synthetic tokens: https://www.shkodiak.com/jwt-radar/demo/
- Privacy policy: https://www.shkodiak.com/jwt-radar/privacy
- Support and security reporting: https://www.shkodiak.com/jwt-radar/support
- Install from the Chrome Web Store: https://chromewebstore.google.com/detail/nkebohofkgdaknjhkodhepccomfbhima
