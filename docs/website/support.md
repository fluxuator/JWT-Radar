# JWT Radar support

JWT Radar is a Chrome extension that finds JSON Web Tokens (JWTs) on websites you allow, copies them and decodes them
in a DevTools panel. It is free. Everything happens in your browser.

## Getting started

1. Click the JWT Radar toolbar icon on a website and choose "Allow this website". Chrome asks for permission.
2. Reload the page. A page that was already open is read only from its next requests on, so the toolbar icon shows a
   reload mark until the first token is found. The first site you allow also restarts the extension once. After every
   site you allow, the popup opens again by itself (Chrome 127 or newer).
3. Use the site as usual. Detected tokens appear in the popup.
4. Press the copy button (tooltip "Copy token") on a token card to copy it. Open DevTools and choose the "JWT Radar" panel to decode it.

A public demo with synthetic tokens is at https://www.shkodiak.com/jwt-radar/demo/.

## Keyboard shortcuts

- Quick Copy: Alt+Shift+J (Option+Shift+J on Mac). Copies the token when exactly one is detected. Otherwise opens the
  popup.
- Other commands (open popup, clear detected tokens, clear copied token) have no default key. Assign them at
  chrome://extensions/shortcuts.

## Common questions

**No token is detected.** The website must be allowed and the popup must show "Scanning on". If it shows "Scanning off",
press the radar in the popup ("Resume scanning"). A page that was open when you allowed it must be reloaded once. JWT
Radar reads the Authorization header of requests, localStorage, sessionStorage and cookies that JavaScript can read.
HttpOnly cookies cannot be read.

**Does decoding mean the token is valid?** No. JWT Radar never verifies signatures.

**Is the clipboard cleared?** Optionally, as a best effort. If auto-clear is on, the token is replaced by a space after
the delay you choose, but only if it is still on the clipboard. Clipboard history tools may keep a copy.

**Where are tokens stored?** In browser memory only (`chrome.storage.session`), never on disk and never sent anywhere.

**How do I open Settings?** Press the gear button in the popup (tooltip "Settings").

**How do I remove everything?** Open Settings, go to "Keyboard shortcuts" and press "Clear now" under "Clear detected
tokens". To stop scanning a website, turn off its switch in "Allowed websites". To revoke it, press the trash button
("Remove website") in the same card. You can also revoke it in Chrome. Uninstalling removes all stored data.

## Diagnostics

If something does not work, open Settings, then "Support & diagnostics", and click "Copy diagnostics". You see the
whole report before you copy it, and you decide whether to paste it into your message. It contains versions,
settings and counts. It never contains tokens, website addresses, cookies or page content, and nothing is sent
automatically.

## Contact

For bugs and feature ideas, open an issue at https://github.com/fluxuator/JWT-Radar/issues. Settings has a
"Report an issue" button under "Support & diagnostics" that opens the same form. For anything else, use the contact details in the Legal Notice at https://www.shkodiak.com/imprint.
Do not send real tokens, in an issue or by email.

## Support the project

JWT Radar is free. Support is voluntary: https://ko-fi.com/fluxuator.
