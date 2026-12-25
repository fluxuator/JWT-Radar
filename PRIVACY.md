# JWT Radar privacy policy

Last updated: 2026-12-26

JWT Radar finds JSON Web Tokens (JWTs) that a website you allowed sends or stores in your browser, and lets you
copy or inspect them. This policy describes what the extension does with that data. It was checked against the
code of the version named in the extension's settings page.

## Summary

- All processing happens in your browser. JWT Radar has no server and makes no network requests of its own.
- JWT Radar does not collect analytics, telemetry, crash reports or usage data.
- JWT Radar does not send tokens, pages, URLs or browsing data anywhere.

## What JWT Radar reads, and when

JWT Radar only reads a site after you allow it. Chrome asks for that permission, and you can revoke it at any time
in JWT Radar settings or in Chrome.

For each allowed site, JWT Radar looks at:

- the `Authorization` header of requests the site makes, to find tokens in the form `Bearer <JWT>`.
- values in the page's `localStorage` and `sessionStorage`, and cookies, that look like JWTs. Cookie detection
  covers only cookies that JavaScript on the page can read (`document.cookie`). HttpOnly cookies are not accessible
  to JWT Radar and are never read.

Paused sites are not read until you resume them.

## What is stored, and where

| Data                                                                                                                     | Where                                     | Lifetime                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Detected JWTs, per browser tab, with the source and the name of the storage key or cookie                                | `chrome.storage.session` (browser memory) | Until the tab is closed, the site is revoked or you clear tokens, or the browser closes                  |
| Allowed sites, related API hosts, pauses and preferences                                                                 | `chrome.storage.local`                    | Until you change or remove them, or uninstall the extension                                              |
| Your OS dark-mode and reduced-motion settings, mirrored for the toolbar icon                                             | `chrome.storage.local`                    | Updated when a JWT Radar page opens or the setting changes                                               |
| A per-tab flag that the open page needs a reload before its earlier requests can be read (tab number only, no address)   | `chrome.storage.session`                  | Until the tab loads again, a token is found, the tab closes, or the browser closes                       |
| A per-tab note that the user cleared the tokens of the tab, so the popup can say so (tab number only, no address)        | `chrome.storage.session`                  | Until a new token is found, the tab closes or moves to another site, or the browser closes               |
| Last copied token, as a SHA-256 fingerprint, with its cleanup deadline if auto-clear is on                               | `chrome.storage.session`                  | Until the cleanup runs, a newer copy replaces it, or the browser closes                                  |
| The result of the last cleanup: fingerprint, copy source and time (no token), so the popup can say "Clipboard cleared"   | `chrome.storage.session`                  | Until a newer cleanup replaces it, or the browser closes                                                 |
| A note for the one-time restart after the first allowed site: where Settings was open, or a flag to open the popup again | `chrome.storage.local`                    | Removed when the extension starts again                                                                  |
| The time the popup last asked for a site permission, so the popup opens again after the permission prompt                | `chrome.storage.session`                  | Removed when the grant is handled. Counts as expired after two minutes, and gone when the browser closes |

Raw JWTs are never written to disk or to `chrome.storage.local`. They are not written to the console either.
Browsers can keep session storage in memory and may discard it earlier than you expect.

Token retention (settings) removes a token once it has not been seen for the chosen time, measured from the last
detection. The popup and DevTools never show an entry past its retention, even if background cleanup was delayed.

## Copying and inspecting tokens

- Copying a token is always an explicit action. It is a press of the Quick Copy keyboard shortcut or a press of a copy button in
  the popup or the DevTools panel. A click on the toolbar icon only opens the popup and never copies. JWT Radar never copies a token
  on its own.
- Quick Copy feedback: after a shortcut copies a token, or fails to, a short message appears
  inside the page you are on. It uses no extra permission, its text is fixed and contains no token content, and it
  fades on its own after 2.5 seconds.
- Keyboard shortcuts run only when you press them: Quick Copy, Clear detected tokens and Clear copied token. Chrome
  stores the shortcut assignments. JWT Radar reads them to show them in settings and does not store them.
- Clear copied token replaces the clipboard with a single space, and only if it still holds the token JWT Radar
  copied. JWT Radar does not replace clipboard content that differs from that token.
- Copying writes the raw token to your system clipboard. Other applications can read the clipboard, and clipboard
  managers may keep a history of copied text. JWT Radar cannot remove those copies. Clear your clipboard history
  after copying sensitive tokens if your system keeps one.
- Auto-clear is best effort. After the delay JWT Radar replaces the token with a single space, but only if the
  clipboard still holds that token. It does not run while Chrome is closed or the device is asleep, and it cannot
  guarantee removal from clipboard history or other devices.
- The DevTools panel decodes tokens locally. Decoding does not verify the signature. A token that decodes, or has
  not expired, is not thereby verified. A token you paste into the Manual decoder stays in the memory of the panel.
  It is not stored, and it is gone when you close DevTools.

## What JWT Radar does not do

- It does not send tokens, pages or URLs to any server, including servers operated by the project.
- It does not load remotely hosted executable code, remote scripts, remote fonts or remote images. All runtime
  dependencies and assets are bundled locally with the extension. The bundled open-source components are listed in
  `THIRD-PARTY-NOTICES.txt`, which ships inside the extension.
- It does not set cookies and does not track you across sites.
- It does not sync data between browsers. `chrome.storage.sync` is not used.

## Support diagnostics

Settings has a "Support & diagnostics" section. If something does not work, you can ask it for a diagnostic report.
This is your choice each time, and it is not telemetry:

- The report is built on your device when you click "Copy diagnostics". You see the whole text first. Then you
  choose to copy it or cancel. JWT Radar never sends it anywhere and never attaches it to an email. You decide
  whether to paste it into a support request.
- It holds these items:
  - the extension version and its manifest version
  - the browser version, the operating system and the CPU architecture
  - whether the service worker answers, and how long it runs
  - whether the needed browser APIs exist
  - whether the clipboard permissions are granted
  - counts of allowed, active and paused sites
  - these settings: token retention, radar animation, token count badge, theme, clipboard
    auto-clear and its delay
  - counters of internal error codes
- It never holds tokens, decoded claims, headers, cookies, website addresses or permission patterns, page content,
  clipboard content, user identifiers, or error messages.
- The error counters live in the memory of the service worker only. They are not written to disk, and they start
  again from zero whenever Chrome restarts the service worker.

## Permissions

JWT Radar asks for these Chrome permissions:

- `activeTab`: to read the URL of the tab only after you click the toolbar icon. The popup then shows the current
  site and offers to allow it.
- `storage`: to keep session token state and your preferences.
- `webRequest`: to read the `Authorization` header of requests on sites you allowed.
- `scripting`: to run the reader on sites you allowed, and to copy text into the page you are on.
- `alarms`: to run the clipboard cleanup timer. Used only when auto-clear is on.
- `offscreen`: to read and write the clipboard for clipboard cleanup and the Clear copied token command.
- `clipboardRead` and `clipboardWrite` (optional): requested together, only when you turn on auto-clear. They let
  JWT Radar read the clipboard once when a cleanup runs, to see whether it still holds the copied token. The clipboard text
  is compared by a SHA-256 fingerprint and is never stored, logged or sent anywhere. Clipboard content that differs
  from the copied token is not replaced.
- Optional host permissions for each site you allow. Nothing is granted at installation.

A host permission covers every path of the site you allowed. Ports are part of the permission: a grant for one
port does not cover another port.

## Your choices

- Revoke a site with the trash button in "Allowed websites" in JWT Radar settings, or in Chrome's site settings. Its
  tokens are removed.
- Pause a site to stop reading it without revoking the permission. Press the radar in the popup ("Pause scanning"),
  or turn off the site's switch in "Allowed websites".
- Press "Clear now" under "Clear detected tokens" in the "Keyboard shortcuts" card of settings to remove all session
  token state. A pending clipboard cleanup is kept.
- Choose how long a token is kept after it was last seen (token retention), or auto-clear the clipboard (off by
  default).
- Uninstalling the extension removes its stored data.

## Chrome Web Store Limited Use Compliance

JWT Radar's use of user data complies with the Chrome Web Store User Data Policy, including the Limited Use
requirements (https://developer.chrome.com/docs/webstore/program-policies/limited-use).

User data is processed locally and exclusively for the extension's disclosed purpose. That purpose is to detect,
copy and inspect JWTs on websites the user authorizes. The data covered is:

- the JWTs
- the values of page storage and cookies that look like JWTs
- the Authorization headers of authorized sites
- the origins of the tabs where they were found
- clipboard text, only during a cleanup check (compared by fingerprint, not stored)

JWT Radar does not transfer user data to any server or third party. It does not sell the data. It does not use the
data for advertising, profiling, creditworthiness or any unrelated purpose. No person can read this data through the
developer, because it never leaves the browser.

JWT Radar does not use Google OAuth and does not access Google account data.

## Links

The extension can link to this policy and to a voluntary support page on Ko-fi. A link is shown only when its public
address is configured. These open in a new tab only when you click them, and JWT Radar sends no token or browsing
data with them. The source code is public on GitHub. The popup, the DevTools panel and the Settings page link to the
repository, and Settings also links to its issue form for bug reports. These links also open in a new tab only when
you click them.

## Contact

Questions about this policy go to the author, Andrii Shkodiak. Use the contact details in the Legal Notice at
https://www.shkodiak.com/imprint.
