# JWT Radar: design

Status: draft, waiting for approval.
Date: 2026-12-13

## Intent

Developers often need the JWT their browser session uses: to call an API by hand,
to debug a token, or to check its claims. Today that means opening DevTools,
finding the request, and copying the header value. JWT Radar makes this a single
click on the toolbar, and gives a DevTools tab that shows the decoded token.

The extension does not send anything anywhere. It is a local developer tool.

## Goals

- Show a toolbar icon that is grey when the current page has no JWT, and coloured
  when it has one.
- One click on a coloured icon copies the most recent JWT of the current tab to
  the clipboard.
- A DevTools panel "JWT" lists the JWTs seen in the inspected tab, decodes header
  and payload, shows `exp`, `iat` and `nbf` as human dates, and offers copy buttons.
- Reading a page's tokens requires an explicit, per-site user decision.
- An options page lists the sites the user allowed and lets the user revoke them.

## Non-goals

- Checking JWT signatures. We have no keys. The signature is shown as raw text,
  labelled "not verified".
- Editing or re-signing tokens.
- Reading HttpOnly cookies. Extensions cannot see them. This is a known limit.
- Syncing anything across devices or machines.

## Anti-goals

- Reading any page that the user did not allow.
- Writing tokens to disk, to `chrome.storage.local`, or to the network.
- Adding analytics, remote config, or remote code.
- Asking for `<all_urls>` at install time. The broad right is requested per site,
  at runtime, by the user.

## Constraints

- Chrome Manifest V3. The background is a service worker, which can stop at any time.
- Chrome Web Store review. The extension must justify each permission, and the
  store listing needs a privacy policy.
- Project conventions (see AGENTS.md): TypeScript, pnpm, Vitest with
  `*.spec.ts` or `*.spec.tsx` next to the code. Dates through Temporal (`temporal-polyfill`), never
  native `Date`. Single quotes, 120-char lines, no em or en dashes anywhere.

## Approaches considered

**A. webRequest plus content script, with per-site opt-in (chosen).**
The service worker watches `Authorization: Bearer` headers on granted sites. A content
script scans `localStorage`, `sessionStorage` and `document.cookie` on granted sites.
The toolbar icon reacts on its own, which is the only way the grey-to-coloured
requirement works without DevTools open.
Trade-off: needs the `webRequest` permission and per-site host grants. The consent
flow in this design keeps the reviewer's and the user's concerns small.

**B. DevTools Network API only.**
No site permissions. But tokens are only visible while DevTools is open, and the
toolbar icon cannot light up before that. Fails the main requirement.

**C. `activeTab` click-only.**
Minimal rights. But the icon cannot know whether a token exists, so it is always
active. Fails the grey-until-token requirement.

Decision: A, as the user chose.

## Permissions model

Manifest (sketch):

```json
{
  "manifest_version": 3,
  "permissions": ["webRequest", "storage", "scripting", "activeTab", "offscreen"],
  "optional_host_permissions": ["<all_urls>"],
  "background": { "service_worker": "background.js", "type": "module" },
  "action": { "default_icon": "icons/grey-128.png" },
  "devtools_page": "devtools.html",
  "options_ui": { "page": "options.html", "open_in_tab": true }
}
```

- Nothing is granted at install. `optional_host_permissions` only.
- The user clicks the icon on a site that is not allowed yet. The popup shows what
  JWT Radar will read on this site and why. A button calls `chrome.permissions.request`
  for that origin, and Chrome shows its own native prompt ("Read and change your data
  on example.com"). The gesture is the user's click, so the call is allowed.
- Once granted, the background starts watching that origin:
  - `webRequest.onBeforeSendHeaders` with a URL filter for the origin.
  - `chrome.scripting.registerContentScripts` for the origin, so the content script
    also runs after future navigations.
- Revoking in the options page calls `chrome.permissions.remove` and unregisters the
  content script. The options page reads the allowed list from
  `chrome.permissions.getAll()`, so there is no second copy of the list to drift.

## Components

| Part                                 | Responsibility                                                                                                                                                             |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `background.ts` (service worker)     | Listens to `webRequest`, receives messages from content script, keeps the per-tab token list, sets icon, badge and popup per tab, runs copy through the offscreen document |
| `content.ts`                         | Scans storage and cookies of the page on granted origins, sends candidates to background                                                                                   |
| `offscreen.html/ts`                  | Clipboard write. The service worker has no document focus, so it cannot write to the clipboard itself                                                                      |
| `popup.html/ts`                      | Permission request for the current site, or a short status ("no JWT on this page")                                                                                         |
| `devtools.html/ts` + `panel.html/ts` | Registers the "JWT" panel and renders the tokens of the inspected tab                                                                                                      |
| `options.html/ts`                    | Lists allowed sites, revokes them, clears the token cache                                                                                                                  |
| `lib/jwt.ts`                         | Pure functions: detect candidates, decode base64url, parse header and payload, read claims                                                                                 |

`lib/jwt.ts` has no Chrome API calls, so it is easy to test with Vitest.

## Detection rules

A candidate is a string matching three base64url segments separated by dots, with the
first segment starting with `eyJ`. It is a JWT only if:

- the header decodes to a JSON object with a string `alg`,
- the payload decodes to a JSON object.

Anything else is dropped. This keeps random `eyJ...` strings out of the list.

Where candidates come from:

- Header: `Authorization: Bearer <token>` on requests of the granted origin.
- Storage: values in `localStorage` and `sessionStorage` (keys are ignored, values are checked),
  and non-HttpOnly cookies. The content script scans on page load and then every 3 seconds
  while the tab is visible. A cheap check per scan keeps this light.

Limitations to state in the store listing: tokens kept only in JavaScript memory
are not seen unless they appear in a request header. An example is a SPA that never
writes to storage.

## Token lifecycle

- Tokens live in `chrome.storage.session` only, keyed by tab id. The session storage
  is cleared when the browser closes.
- A tab's list is cleared when the tab navigates to a different origin, and when the tab closes.
- Duplicate tokens are merged. The list is ordered by when each token was first seen.
- The toolbar copy takes the most recently seen token of the tab.

## Toolbar behaviour (per tab)

The popup is set per tab with `chrome.action.setPopup`, so one click does the right thing:

| State                | Icon               | Popup           | Click                                                    |
| -------------------- | ------------------ | --------------- | -------------------------------------------------------- |
| Site not allowed     | prohibited radar   | permission page | opens permission page                                    |
| Allowed, no token    | scanning radar     | status page     | opens status page                                        |
| Allowed, token found | radar with markers | empty           | copies latest token, badge shows a check for about 1.5 s |

The toolbar icon is a radar on a transparent background. It is not the dark square of the application logo, which
stays in the popup header, Settings, DevTools, the store assets and the manifest `icons`. Every state is drawn at run
time by `src/lib/toolbar-icon.ts` for the icon set in use, at 16, 24 and 32px. The only files are the manifest default
icon `icons/light/inactive-*.png`, which Chrome shows before the service worker draws anything.
`node scripts/toolbar-icons.ts` writes them from the same drawing. The light and the dark set are both mid tones, so the
set that does not match Chrome's own toolbar theme still reads.

- Size: the radar fills about 94% of the canvas. On the 32px canvas the rings have radii 4.5, 9.5 and 14.5, and a stroke
  of 1.7. The 16px and 24px sizes keep the same proportions, with radii and strokes tuned by hand so that the rings stay
  crisp. Strokes do not shrink in step with the canvas: the thinnest stroke is 1.25px at 16px.
- Status overlay: a disc of radius 9 with a white symbol, centred at (22, 11) on the 32px canvas. It is in the upper
  right on purpose: Chrome draws its own badge (the token count, the reload mark `↻` or the failure mark `!`) at the
  lower right, and the badge must not cover the status. The rings under the disc and a 1.25px gap around it are cut
  away, so the gap is transparent. The disc never has a background. Chrome sizes its badge itself, so JWT Radar does
  not resize it.
- Markers (tokens detected): pink at (8, 8), violet at (7, 21) and cyan at (22, 7), radius 2.75 (1.7 at 16px). They
  stay in the upper and left part, away from the badge. The resting beam points at the cyan marker.

| State                        | Radar                | Mark                                                        |
| ---------------------------- | -------------------- | ----------------------------------------------------------- |
| Website not allowed          | grey rings           | strong diagonal prohibition stroke, with a transparent gap  |
| Waiting for tokens, no token | slate rings          | cyan beam and a faint sector, no markers, no overlay        |
| Tokens detected              | slate rings          | beam, sector and the pink, violet and cyan token markers    |
| Scanning off                 | grey rings, no beam  | amber disc (`#B7791F`) with two white pause bars, see below |
| Token copied                 | slate rings, no beam | green disc (`#15803D`) with a bold white check              |
| Expired tokens               | slate rings, no beam | amber disc with a bold white exclamation mark               |
| Unsupported page             | grey rings, no beam  | grey disc with a bold white X, no diagonal stroke           |

Scanning off draws two bold white pause bars in the amber disc at every size. This is the only paused symbol: there
is no sleep icon, crescent moon or lock (a lock would suggest a missing permission). The popup's website status block
shows the same two pause bars in amber, with no circle behind them.

Copying a token shows the copied icon for 2 seconds, then the icon of the real state comes back: a paused site goes
back to Scanning off. The radar sweep (24 frames, 40 ms each, started when tokens are found) is the Tokens detected
radar with the beam turned.

The row for "Allowed, no token" covers both of its cases: a page that still needs a reload and a page that was read from
the start. Both draw the waiting radar.

The tooltips use the popup's words: "Website not allowed", "Scanning on, waiting for JWT tokens", "Scanning off",
"Unsupported page", "Reload the page to find tokens", "Click to copy token" (or "n tokens detected"), "Token expired"
and "JWT copied to clipboard". The unsupported icon appears only where Chrome shows the tab's URL and it is not http or
https, such as an extension page. Without the `tabs` permission Chrome hides the URL of other pages, so a chrome://
page shows the Website not allowed icon in the toolbar. The popup still says "Unsupported page" there.

A page that was already open when its site was allowed is marked in session storage (`reload:<tabId>`). The extension
sets the mark when it injects its script into the open page. The mark is cleared when the tab starts loading, when a
token is found for it, or when it closes. Adding a related host marks the open
tabs of its website too, because requests to the new host are read only after a reload. Only a marked page
is "waiting": a reload is the one thing that shows its earlier requests. An allowed page with no mark was read from
its first request. So the toolbar icon is the waiting radar with the tooltip "JWT Radar - Scanning on, waiting for JWT
tokens". It has no `↻` badge. The popup shows the Idle view below instead of Reload required.

While a marked page is waiting for its first token, the toolbar icon carries a reload hint. The user sees the
next step without opening the popup:

- Badge text `↻` in the normal graphite badge colour, and the tooltip reads "JWT Radar - Reload the page to find
  tokens". It is shown whatever the "show token count" preference says, because it is a hint and not a count.
- It is derived from the same state as the popup's Waiting view. It appears right after the site is allowed, also
  after the one-time extension restart. It disappears when the first token is found, the site is paused or
  removed, or the tab moves to another site.
- It never covers the failure mark: the red `!` after a failed copy wins while it is shown.
- Chrome's permission prompt closes the popup that asked for it, and the popup marks its request. The mark expires
  after two minutes. The first site ever allowed also makes the extension restart once (see
  `src/background/restart.ts`), and the restarted extension opens the popup again with `chrome.action.openPopup`. Any
  later site that the popup asks for needs no restart, and `afterGrant` opens the popup again right after the grant.
  In both cases the user lands on the Waiting view and its "Reload page" button. Chrome before 127 refuses the call, or
  Chrome refuses it when no window has focus. Then the badge stays as the hint, and a support report counts the refusal
  as `popup OPEN_FAILED`. A site allowed anywhere else, for example in `chrome://extensions`, does not bring the popup
  back. Allowing a site in Settings reopens Settings instead.
- The hint reloads nothing and sends no notification. It needs no extra permission.
- The same message is written out where the user looks next. One place is the popup's Waiting text ("One more step left: reload
  this page so JWT Radar can read its requests."). The other is a confirmation under the Add field in Settings, shown
  only after a website was added ("Website added. Reload its open tabs to start scanning."). No system notification is used:
  it would need the `notifications` permission.

`chrome.action.openPopup` is used to bring back a popup that Chrome closed: after the restart that follows the first
allowed site, and after a later site that the popup asked for (`src/background/reopen-popup.ts`). The mark that the
popup sets decides both. Everywhere else the per-tab `setPopup` covers the need.

## Settings: keyboard shortcuts

- Keyboard shortcuts card (Settings): the two clear commands also have a "Clear now" button, which sends the same
  action as the shortcut. Quick Copy and Open popup have no button, because they act on the active tab, which is the
  Settings page itself.
- After a press, the result shows on the same line as the button for 3 seconds. It shows in a status region that
  screen readers announce, so the row height never changes. The result is one of these:
  - "Detected tokens cleared" or "Clipboard cleared" (success colour with a check).
  - "The clipboard content changed. JWT Radar did not clear it." when the clipboard no longer held the copied token.
  - "Nothing to clear" (muted).
  - "Could not clear. Try again." (error colour).
- The background accepts Clear copied
  token only from the Settings page URL (Settings opens in a tab), never from a web page.
- "Clear now" is a compact link-style button (`link secondary link-with-icon`). It shows muted 12px text with underline and a
  12px icon (trash for detected tokens, clipboard with a cross for the copied token). It sits 8px below the description.
  Hover takes the foreground colour, focus shows the shared focus ring. The shortcut or "Not assigned" stays
  vertically centred on the right.
- Each "Clear now" is enabled only when there is something to clear. This means a detected token in any tab, or a copied token
  still tracked for cleanup. Otherwise it is disabled (dimmed to 0.45, no underline) with a tooltip saying why, and it
  updates as soon as session storage changes.

## Adding a website (Settings)

A host permission covers a whole host, never one path. The Add field therefore removes a path where the user can see
it:

- A pasted address with a path is replaced at once by the host pattern (`https://example.com/app` becomes
  `https://example.com/*`).
- A typed one is replaced when the field loses focus. The field is never rewritten while the user types.
- A line under the field says "JWT Radar removed the path. A permission covers the whole website." It goes away on the next
  keystroke. An address without a path, or with only `/` or `/*`, is left as typed.
- Under the field there are three helper lines, in the muted text style and close together. They are "You can use Chrome match
  patterns.", "JWT Radar scans only the websites you allow." and the port range note. The port range note has a
  12px help icon before its text (the same icon as the help trigger) and only the example `localhost:8000-8005`.
  The scheme default (localhost is HTTP, other hosts HTTPS) is shown in the preview and in the help popover, not
  under the field.
- The Related hosts panel opens with one muted hint line. The line says what a related host is: another server the site
  calls (an API on another host or port). The line also says that its requests are read only after it is allowed there.
- A port range (`localhost:8000-8005`, host:start-end only, both ends included, at most 50 ports) is JWT Radar's
  shortcut, not a Chrome match pattern. It becomes one pattern per port and is requested in one permission request,
  so Chrome shows one prompt for all of them. Ports that
  are already allowed are left out of the request and named in the preview.
- After a website is added, a confirmation with a check mark in the success colour appears under the field: "Website
  added. Reload its open tabs to start scanning." It is the same status component as "Report copied", it reserves
  no room while empty, and it goes away when the user starts typing again. After the one-time restart that follows
  the first site added here, Settings opens with `#site-added` so the confirmation is shown again, and the hash is
  removed.
- These Related host entries cannot be added: a wildcard, an invalid host, and a port range that is reversed or too large.
  Such an entry shows the reason in the field error style under its field, the same as the Add field. The Add button stays disabled.
- Path-limited detection is not offered. It would be a filter, not a permission, so it needs its own decision.

## Popup and DevTools UI

Every popup state is built from the same shared parts:

- `Header` (compact logo, title, Settings)
- `SiteStatusBar` (hostname and status, always directly above the footer, or directly above the bottom action area in
  the onboarding states)
- `PopupStateAction` (the circular visual, see "Popup state action")
- `BottomActions` (the shared action area)
- `Footer`

A new popup state must use these parts. It must not add its own spacing, type sizes or state-specific
CSS beyond the icon tone and its actions.

Popup states (light and dark use the same layout). The site row never sits next to the radar and never in the header:

```
Tokens                   Waiting                  Paused, no tokens        Not allowed
header                   header                   header                   header
Detected tokens (n) +    radar (animated)         radar (static)           (1) Allow > (2) Reload
copy feedback            Waiting for JWT tokens   Scanning off             shield circle
card, card, ...          description              description              Website not allowed
DevTools block           related hosts hint       related hosts hint       why it is needed
radar                    site row                 site row                 [ Allow this website ]
Pause scanning                                                             [ Manage allowed websites ]
site row                 footer                   footer                   site row
footer                                                                     footer

A paused site with tokens is the first column: same list, heading, counter, hint, radar, site row and footer, with the
radar still and "Resume scanning" as its label. A paused site without tokens is the second column with the paused
texts in the same places. See "Pause and resume" below.

Reload required                              Unsupported
header                                       header
Website allowed > (2) Reload page            globe circle
reload circle, "Almost ready"                Unsupported page
Reload the page to start detecting tokens.   Open an HTTP or HTTPS website.
related hosts hint                           (no site row, no actions)
site row                                     footer
[ Reload page ]
footer
```

Rules:

- The site row (`SiteStatusBar`) is one full-width row of information, not a control. The globe icon and the hostname
  are on the left. The status with its own icon is on the right. It has no dropdown arrow and no action. The status
  says the current state in a short phrase. The phrases are: "Not allowed" (amber, ban icon), "Reload required" (amber,
  refresh icon), "Scanning on" (cyan, small radar icon) or "Scanning off" (amber, static pause icon of two bars). The hostname is 12px and takes every pixel the
  status leaves. It is cut with an ellipsis only when it must be, and its tooltip is the full name. The status
  (11px, 13px icon) never shrinks or wraps. Both icons sit 4px from their text. The longest expected host, `krokodil-uat.train-dev.flix.tech`, fits next
  to "Scanning on". Next to "Reload required" it is cut, which is the intended trade.
- Waiting is the "reload required" state. The header status is an amber "Reload" label with a refresh icon,
  not the cyan "Scanning on". It is derived from the data (allowed, not paused, no token read yet, and the page was
  open before it was allowed). This is the same condition as the Waiting view. An allowed page that was read from the start
  and has no token shows the Idle view instead, with the cyan "Scanning on" status. Once a token is read, the status is "Scanning on" again.
- Idle ("Waiting for JWT tokens", activity icon in a cyan 44px badge, "Tokens will appear here as soon as they are
  detected.") has no progress line and no Reload. After the user clears the tokens of the tab (Settings or the clear
  shortcut), until a new token arrives, the description says "Tokens were cleared. If the site sends them only when it
  loads, reload the page." in the same place, still without a button. Its one action is "Pause scanning", the same button as the token
  list, so a site can be paused before any token is found. It keeps the related hosts hint (title "Missing tokens?")
  with the same two links as Waiting. The popup is as tall as its content.
- Every state circle (the radar and the icon circles) is 60px. Icon circles are passive and neutral: `--surface` with a
  `--muted` icon, in the same place as the radar.
- Waiting shows a two-step progress line above the badge, centred. It has "Website allowed" with a green check in a
  20px circle tinted 16% green. Then it has a 1px line. Then it has "2 Reload page" in amber in a 20px circle tinted
  16% amber. The
  labels are 12px, weight 500. Green is the completed step, amber the current one.
- The two-step line is the initial website setup. It does not promise that tokens will be found.
- The hint under the button sits below a 1px divider (12px above and below it). It is left-aligned, in 12px muted
  text. It has three parts. The first is the title ("No tokens after reloading?" in Waiting, "Missing tokens?" in
  Idle) in weight 600 and foreground colour. The second is, 6px below the title, "Your application may send
  authenticated requests to another domain." at line height 1.5. The third is the links, 12px below that. This one
  shared component serves both states. Under it are two secondary text links (the Settings link style, each with a
  12px icon). They are stacked vertically with 8px between them and their icons in one column. "How to find related hosts"
  (circle-help icon, because it opens a popover on this page and not another page) opens the how-to popover. "Manage
  related hosts" (gear icon) opens Settings in a new tab on this website's Related hosts panel, expanded. The links stay in the muted secondary colour, not the violet of
  the mockup, because violet is the DevTools accent. There is no separator between the links.
- The how-to popover is a sheet 12px from the sides of the popup with 12px padding. Its top is 53px
  from the top of the popup, so the header with the logo stays visible. It grows downward by its content and may cover
  the hint block under it (in the shorter Idle state, also the divider). It adds no height to the popup and has no
  scrollbar. It has a heading "How to find related hosts" (13px, weight 600) with a
  Close button (24px hit area, 14px cross) at its right. Then it has four steps in 12px / 16px text with 4px between
  them. The DevTools labels (Network, Fetch/XHR, Headers, Request Headers, Authorization: Bearer, General, Request URL)
  are in weight 500. The steps are:
  1. Open DevTools and the Network tab.
  2. Reload or repeat the action (the Fetch/XHR filter narrows the list).
  3. Select a request and look for Authorization: Bearer under Request Headers.
  4. Copy the host from Request URL, add it as a related host, then reload.

  A muted 11px note says that Fetch/XHR does not cover every authenticated request. The note also says that JWT Radar
  cannot see requests to hosts that are not allowed. So the check is manual. At the bottom, a
  full-width "Manage related hosts" button (gear icon, the standard secondary button, 28px high) opens the same Settings
  panel. At the normal popup height the sheet has no scrollbar. It scrolls only when the popup is shorter than the
  content. Focus moves to Close when it opens. Escape and Close dismiss it and return focus to the link that opened it.
  A click outside also dismisses it. It is named by its heading for screen readers. It reuses `HelpPopover` (styles in
  theme.css). No permission is requested from it.

- Reload required uses a passive 60px circle with the refresh icon, the title "Almost ready" and "Reload the page to
  start detecting tokens.". The one action is the primary "Reload page" button in the bottom action area, directly
  above the footer, in the graphite primary style (never purple). There is no "later" button: closing the popup
  already postpones the step.
- Waiting has no "Disable monitoring" action. Removing a site's permission stays in Settings.
- Waiting offers only "Reload page". It uses the dark primary style, because it is the next step after enabling. Pause is not shown here: the site has not been read yet, so there is nothing to pause.
  Pause appears in the token list, and Settings still has the site switch.
  The Waiting popup closes by itself when its tab starts loading (also after a reload with the keyboard). So it never
  keeps asking for a reload that already happened. A token list does not close.
  Reload reloads only the tab the popup belongs to and runs only on click. Enabling a site does not reload it,
  because the page's Authorization header is read only for requests sent after the permission is granted. The
  reason: the user needs a visible step after "Allow this website". Reload needs no extra permission.
- Disabled ("not allowed") keeps explicit consent: enabling is a direct click that asks Chrome for the host permission.
  The header status is an amber "Not allowed" label with a ban icon. The same two-step line is shown with step 1 "Allow
  website" current (amber, 1) and step 2 "Reload page" waiting (muted grey, 2). The icon is a shield-plus in a passive
  60px circle. The title is "Website not allowed" and the description "JWT Radar detects tokens only on websites you
  allow. All processing stays in your browser.". The bottom action area follows: "Allow this website" (graphite primary)
  and below it "Manage allowed websites" (secondary, gear icon). The site row comes last, directly above the footer, as
  in every other state. Amber stays on the status, the progress step, and the icon. After the grant the state becomes Waiting,
  where step 1 is complete.
- Unsupported ("Unsupported page") is the state for a tab JWT Radar cannot read, such as chrome:// or the new tab page.
  It uses the same passive 60px circle as the setup states, in neutral grey (`--surface` background,
  `--muted` globe icon, no amber). Below it are the heading "Unsupported page" and the description "Open an HTTP or
  HTTPS website to get started.", centred. It shows no website status bar, no setup steps and no actions. The popup is as
  tall as its content, with the usual header and footer.
- Unsupported page (DevTools panel): the panel uses the popup's rule: a tab without an HTTP or HTTPS origin is
  unsupported (`TabTokensResponse.unsupported`, set by the service worker from `originOf`). It never shows "Enable
  JWT detection" there, because no allow action can help. The DevTools tab stays: `src/devtools/devtools.ts` creates
  the panel for every page, and Chrome cannot remove a created panel, so this state is the fallback on pages the
  extension cannot read. It uses the shared panel empty state below, with an 80px neutral circle (`--surface`,
  `--muted`) and a 48px globe, the heading "Unsupported page", the description "Automatic JWT detection is only
  available on supported HTTP and HTTPS websites." (at most 340px wide) and a secondary pill button "Open manual
  decoder" with the code icon. The button opens the Manual decoder view. Nothing opens it by itself, and a manual
  session in progress stays as it is. The sidebar hides the filter input and Refresh and keeps the "Detected tokens
  (0)" heading, the Manual decoder entry, its size and the footer. The panel polls, so it follows the inspected tab
  between supported and unsupported pages without reopening. Cached tokens are not deleted.
- DevTools empty states (`EmptyState variant="panel"`, used for Waiting, Website not allowed, Scanning off, Reload
  required and Unsupported page): one layout for all of them. The visual is 80px: a circle (existing tone colour, or
  `--surface` for neutral) with a 48px icon, or for Waiting the bare animated radar (`TokenRadar`, no markers, no
  circle behind it, no hover, no pointer cursor, no Pause or Resume; the sweep stops with reduced motion). The
  heading follows 20px below the visual, then the description (at most 340px, balanced), the action (16px above) and
  the helper text (12px above, 12px / 16px muted). The group is centred horizontally and vertically in the detail
  area with auto margins inside a scrolling flex column, with at least 32px above and below. A short panel scrolls
  and never clips. No card, border or shadow is added. Waiting reads: "Tokens will appear here as soon as they are
  detected.", the secondary pill "Reload page" (refresh icon, reloads the inspected page) and "You can also perform
  an action that sends an authenticated request.". The scanning radar is never drawn while scanning is off. The filter
  has no empty state: with no match the list is empty and the inspector keeps the selected token.
- Clipboard tip (popup): after the first successful copy, while auto-clear is off, a compact hint appears under the
  radar action. A 1px divider is above it. Then there is a neutral 14px lightbulb at the left (1px down, level
  with the first line). Then there are two left-aligned lines in 12px / 16px muted text. The first line is
  "Automatically clear copied tokens after a delay." The second line is the underlined link "Enable clipboard
  auto-clear" (foreground colour, 4px below). The link opens Settings in a new
  tab on the Auto-clear clipboard switch (`#security`: the page scrolls to it, focuses it and drops the hash). It is a
  link, not a button: no card, no tinted background. It is shown once (`clipboardHintSeen` in local storage records
  that) and never while auto-clear is on. It does not switch auto-clear on.
- DevTools panel empty states use the popup's headings, icons and tones, in the panel layout described below. The states are: "Enable JWT detection"
  (amber shield), "Scanning off" and "Reload required" (amber refresh, only for a marked page). The last state is
  "Waiting for JWT tokens" (cyan activity). The panel has no actions. Its descriptions point to the popup.
- Related hosts (Settings, Allowed websites): the panel is nested under its website, 16px in, with a thin line at its
  left and 12px of padding. It has no Close button (the chevron opens and closes it) and no divider between the
  "Related hosts" heading and its content. The divider sits under the whole website entry, expanded content included.
  The field and "+ Add host" share the main "+ Add" row styling (36px, primary button, 45% opacity when disabled). The
  button is disabled for an empty or invalid host and for a host that is already listed or is the website itself
  ("Already added." shows in the last two cases). Enter adds a valid host. Existing hosts sit in the same nested column.
- Security card (Settings): a short paragraph at the top explains the clipboard timeout. After the delay JWT Radar
  replaces the copied token with a space, but only if the clipboard still holds that token. Auto-clear stays off by
  default. It needs the clipboardRead permission, which is requested only by the user's click on the switch.
- Header: the 32px logo file drawn at 28px, title 15px, Settings icon 16px in a 32px hit area, 8px vertical padding. The
  same compact header is used in every state, and it carries no website row.
- EmptyState: an optional `lead` slot above the icon (used for the setup progress).
  Icon 28px with 12px below it, heading 14px / 20px, and description 13px / 20px with 6px above it. It has 16px
  padding above and none below. So the last action sits 12px above the footer divider like in every other state.

Popup, allowed with tokens:

```
JWT Radar                                              [gear]
Detected tokens (3)                  v Copied to clipboard
+--------------------------------------------------------+
| [key] Authorization header                [copy] [trash] |
| bf47411c                                                  |
| (clock) Expires in 2 days                                 |
+--------------------------------------------------------+
   (scrolls when the popup reaches 600px)
</> Detailed inspection in DevTools [⌥⌘I]   (one line, neutral surface)
          (radar, 60px)
        Pause scanning
[globe] app.example.com                       Scanning on
Local processing only.                                      v0.x
```

The popup takes its natural height up to Chrome's 600px limit. Only the token list scrolls. The header, the hint, the
radar, the site row and the footer keep their size. The popup page itself never scrolls: nothing inside the list may
reach outside the list box (`.token-list` is the containing block of its absolute children, so they are clipped with the
cards). With 10 tokens the list shows its own scrollbar and the page has none.

### Compact layout (token list first)

The normal layout is the one above. The popup takes the **compact layout** when the user shows the expired tokens
("Show N expired tokens"), and when the list has more than three cards (`COMPACT_MIN_ROWS` in
`src/popup/list-layout.ts`). Only these counts decide: no measured height, so the layout cannot flip back and forth.
"Hide expired tokens" gives the normal layout back when three cards or fewer remain. There is no visible switch for
the layout, and the expired-token preference and filter do not change.

In the compact layout:

- The "Detailed inspection in DevTools" block is hidden completely, with its margins and spacing. It stays in the
  markup with `aria-hidden`, and it is not replaced by an icon, a link or a placeholder.
- The large radar becomes a full-width pill: 36px high, the existing secondary surface (`--surface`) and subtle border
  (`--border`), fully rounded. A 24px radar and the label ("Pause scanning" or "Resume scanning") sit together,
  centred, 8px apart. The whole pill is the button. The radar is the same component with the same animation and
  markers. When scanning is paused it stops, as in the normal layout. Hover and pressed change the pill colour only:
  the radar does not lift, and the Pause or Play glyph is not drawn, because 24px is too small for it. Keyboard focus
  puts the ring round the pill.
- The large radar in the normal layout stays a standalone circle: no pill, card, surface or visible border. The pill
  surface and border exist only in the compact layout.
- The change is one animation of `--duration-layout` (250ms, `--ease-interact`). The radar circle shrinks from 60px to
  24px while the label moves from under it to its right, the pill surface and border fade in, the DevTools block
  collapses and fades out, and the list grows. It is the same elements moving, so the radar is not restarted, the
  markers keep their places, and scanning does not stop. With `prefers-reduced-motion` the change is immediate.
- **The popup keeps its height.** Before the change, `holdPopupHeight()` freezes the current height of the popup. The
  list takes every pixel the radar and the DevTools block free, and cards that appear scroll inside it. The header,
  the heading, the website row, the footer separator, the footer and the outer edges do not move at any frame of the
  change. After "Hide expired tokens" the hold ends when the animation has ended, and the popup sizes itself again.
  The list keeps growing while the hold lasts, so the way back is the same motion in reverse: the radar grows out of
  the pill and the list gives up the space, with no jump of the radar block or the website row at any frame.
  A popup that is already 600px high needs no hold. Outside the compact layout nothing is held and the popup keeps
  its natural height. Only the list scrolls.

Vertical rhythm (CSS tokens `--space-xs` 4, `--space-sm` 8, `--space-md` 12, `--space-lg` 16):

- Token list to DevTools block: 12px. The block is a compact one-line information row on the neutral `--surface`
  (same as the website row), 32px high, 8px / 10px padding, `--radius-section`. It holds a muted violet code icon,
  the text "Detailed inspection in DevTools" and, directly after the text, a keycap (`⌥⌘I` on macOS, `Ctrl+Shift+I`
  on other systems, 16px high). It is information, not a control. Its tooltip is "Open DevTools and select the JWT
  Radar tab." A screen reader hears the shortcut spoken in full. It never wraps or clips on either platform.
- Clipboard feedback sits in the "Detected tokens" heading row, at the right. It is 11px, has a green check circle
  and the text "Copied to clipboard" or "Clipboard cleared", with no background, border or toast. It fades in and
  out over about 2 seconds (`--duration-feedback`), is a live region, and never changes the height or position of
  anything. It shows only after a real success. A failure shows "Could not copy. Try again." in the error colour
  in the same place.
- The radar is 60px with its label 16px under it, and the site row 8px under the label.
- Last action (or last text, when there is no action) to the footer divider 12px in every popup state.
- Cards, the site row and the footer all end on the same right edge. The scrollbar sits in the popup padding.
- Footer right side: installed version, then the GitHub icon (16px, muted, focus ring violet). It opens the public
  repository in a new tab and is labelled "View source on GitHub" for screen readers. It is the same in the popup
  and the DevTools panel.

Token card (`TokenCard` in `src/popup/token-card.tsx`), exactly three single-line rows on the left and one action area
on the right. Each row is 16px high with a 12px icon and 4px before its text, so the three icons share one column and
the three texts start at the same x. Rows are 2px apart. A long text is cut with an ellipsis and never wraps, so every
card is the same height whatever its source, name or expiry, and the action pill never moves or shrinks.

- Row 1, the source, as an icon and a label with no background (`SourcePill`, 11px, weight 500). The sources are:
  Authorization header (key), Local storage (database), Session storage (layers), Cookies (cookie). The label is
  `--muted` (4.5:1 on `--panel`). Only the icon is coloured, with the `--source-*-fg` tokens (teal, violet, blue,
  amber), checked for 3:1 against `--panel` in both themes. There is no fill, border, shadow, accent strip or card
  background. A token found in several places shows one label per source, on the same line.
- Row 2, the identifier, with a neutral (`--muted`) icon.
  - A token with a key or cookie name (the real name from the detected metadata, never one made up from the source)
    shows that name with the Tag icon, in the UI font, 12px, `--fg`. The fingerprint is not shown beside it. Its
    tooltip is the complete name.
  - A token without a name (an Authorization header) shows its short fingerprint with the Fingerprint icon, in
    monospace, 11px, `--muted`. There is no "Fingerprint", "Authorization header" or "Bearer token" word on the row.
    Its tooltip is: "First 8 characters of the token's SHA-256 hash. Helps distinguish tokens without displaying their
    contents." This describes `fingerprintOf` in `src/lib/clipboard-cleanup.ts` (SHA-256 of the whole token, hex), and
    the card shows the first 8 characters. It is a display aid, not a unique id: the full fingerprint stays the
    identity of the card.
  - Cards that show the same name as another visible card also show their short fingerprint after the name
    (`ambiguousFingerprints` in `src/popup/view.ts`), in muted monospace, and the tooltip reads "name (fingerprint)".
    Only these cards get it. The name is cut first, the suffix keeps its size.
  - The raw token is never shown, and DevTools keeps the full source and fingerprint.
- Row 3, the expiry, 11px and muted, with the Clock icon (see below). Its tooltip is the exact expiry with seconds, the
  time zone name and its UTC offset, for example "Expires 2026-12-15 12:00:00 (Europe/Berlin, UTC+01:00)". Expired
  tokens keep the red status. A token without an exp claim says "No expiry" in neutral text with the same Clock icon,
  and its tooltip is "No expiration claim (exp)". An exp claim that cannot be read keeps its own error state and is not
  called "No expiry". Nothing says that a token without exp stays valid for ever.
- The card is not a button. Copy and Remove are two real buttons, in that Tab order.

Token actions (`.token-actions`): one segmented pill, 88px wide and 32px high, centred vertically in the card. It has a
1px `--border`, the `--surface` fill and a full pill radius. Copy (left) and Remove (right) are two equal segments
with a thin vertical divider between them. Each segment is its own button with its own hover (`--surface-hover`),
pressed (`--surface-pressed`) and focus state. Only Remove turns `--color-error` on hover. The outer size is the same
in every state.

- Copy: copy icon. Remove: trash icon, neutral by default and `--color-error` on hover, tooltip "Remove detected
  token". It removes the token from JWT Radar's cache only. It does not invalidate, revoke or log out anything, and the
  token can be detected again. A pending clipboard cleanup is not cancelled.
- Countdown pill: when a copy starts an auto-clear countdown, the Copy segment grows over the whole pill, in
  200ms (`--duration-expand`) ease-out. The divider and Remove fade out at the same time. The pill itself keeps its 88px by 32px
  size, border and fill. Remove becomes inert (not focusable, not clickable) while it is covered. Inside, from the left: "Clear in" (11px, regular
  weight, muted). Then the 30px countdown ring is at the right end, with the remaining time centred in it in tabular
  numerals. Times under a minute read 42s, 9s, 1s. A minute or more reads 1:00, 2:35, 9:59. Nothing longer is ever shown:
  a 10 minute delay reads 9:59 for its first second and still lasts 10 minutes. The number is 9px (7.5px for four
  characters), so at least 1.6px stays clear between it and the ring stroke. The ring keeps its colour steps: green, amber for the
  final 30 seconds, red for the final 10. No shadow or glow. The pill is still the Copy button, so a second click
  copies again and restarts the countdown.
- When the cleanup really clears the clipboard, "Clipboard cleared" (check circle, two short lines) shows in
  the same pill for 2 seconds. The heading row shows the same words as clipboard feedback. Then the two segments come back. The result is read from the background's cleanup
  result, which is written only after the write succeeded. If the clipboard changed meanwhile, or the write failed,
  nothing is shown. A copy made in the Manual decoder never marks a detected card.
- Auto-clear off: no countdown. The copy icon turns into a green check for 1.5 seconds (a red alert on failure).
  "Copied to clipboard" shows in the heading row.
- The card, the text and everything around the area never change size or position in any of these states.
- Reduced motion: no transition, the states switch at once.
- Focus: the shared 2px violet ring follows the segment. Inside the pill it is drawn 2px inside the segment (`outline-offset: -2px`), so the pill border never clips it, also while Copy fills the pill. A mouse click leaves
  no ring: `trackInputModality` (`@fluxuator/plugwright/lib`) sets `data-input` on the root, and the shared rule in
  `theme.css` draws no ring while it is `pointer`. Any key press switches back at once, and focus is never moved.

Superseded older notes below (kept for history): the card was one button with a single 32px action slot.

Copy feedback:

- "Copied to clipboard" is 11px, success green with a check-circle icon, at the right of the heading row. It shows
  for about 2 seconds and only after a successful clipboard write. A failure shows "Could not copy. Try again." in
  the error colour.
- The heading row keeps its height, so showing or hiding the feedback never changes the popup height.
- The action area on a card is described under "Token actions" above. The caption sits beside the ring inside the pill.
- Clipboard countdown: the ring has the tooltip "Time until the copied token
  is cleared from the clipboard". This tooltip is also the ring's accessible name (the card's name keeps the seconds left).
  The ring and the number inside share one semantic colour. The colour is `--color-success` (green) while more than 30
  seconds are left. It is `--color-expiring` (amber) for the final 30 seconds. It is `--color-error` (red) for the
  final 10. This holds whatever delay is configured. The colour eases between tones (600ms) and the arc follows the
  time left (1s linear). Both are instant under reduced motion. The track is the same colour at 18% opacity. The number is always shown. The
  countdown is shown in the popup only: the toolbar icon never carries it.

Expiry on a popup token card is metadata, not a control. It is an icon followed by a short text, 11px, with no
border and no background. The icon is at the left edge of the card text. A valid token reads "Expires in" with one unit:
"Expires in 4 days", "Expires in 2 h", "Expires in 33 min", "Expires in 42 s". Otherwise "Expired", and "No expiry" with
the same Clock icon. A token that is not yet valid reads "Not yet valid". The
icons and colours are unchanged: neutral for valid, amber for expiring soon (under 5 minutes, the triangle icon), red
for expired. The tooltip, also read by screen readers, has the full wording and the exact local time. For example,
"Expires in 2 h (2026-12-13 14:00)" or "Expired 15 min ago (2026-12-13 11:45)". The thresholds and the card size do not
change. In the DevTools panel the same status is a status badge with the long wording (see "Status badges" below).

Status badges (`StatusBadge` in `src/ui/chip.tsx`) are the one badge style for informational status. A badge has a soft tint
with its text colour, no border and no shadow. It is 22px high with 8px side padding. It has 11px medium text and a
12px icon 4px before the text. There are 6px between badges. Badges have no hover effect and no pointer cursor. Tones
and their colours come from the `--badge-*` tokens in `theme.css`, never from a component. The tones are: neutral
(clock, help), success (check) and warning (triangle for expiring, shield-alert for an unverified signature).
The last tone is error (circle-x for expired or a failed decode).
A success badge only says the token decoded. It never says the signature was checked. Counters, buttons, navigation
labels and plain metadata (the popup token card expiry) are not badges.

Token card states are separate:

- Default: neutral 1px border, no hover change on the card itself (it is not a control). Each segment of the action pill
  shows the shared hover and pressed colours. Keyboard focus: `:focus-visible` shows the shared 2px violet ring round the
  focused button. There is no selected state in the popup.

Verification matrix. Check each state in light and dark before a popup change is done. The states are: unsupported, disabled, waiting,
paused without tokens, paused with one token, paused with several tokens, one token, several tokens, scrolling list, successful copy, countdown, countdown completion, copy failure,
keyboard focus.

DevTools panel (`src/panel`, two-pane inspector):

```
[ Filter tokens ............ ] [refresh]    | Token 1 of 2 (latest first)
Detected tokens (2)                         | [Expires in 2 h] [Decoded] [Signature not verified]
 > Token 1 · HS256                          | Decoded | Claims
   Local storage                            | v Header      2 properties            [copy]
   [Expires in 2 h]                         | v Payload     4 claims                [copy]
[ Manual decoder ] (last item)              | > Signature   HS256 · Not verified    [copy]
                                            | Timestamps / History
                                            | Local processing only.        v1.0.0
```

- Two tabs: Decoded (default) and Claims. Decoded lists Raw JWT first, then Header, Payload, Signature, Timestamps,
  History and Token comparison. Header, Payload and Timestamps are expanded by default. Signature, History, Token
  comparison and Raw JWT are collapsed.
- Raw JWT is one section in both modes. For a detected token it is read-only, pre-filled with the token, collapsed by
  default and collapsed again whenever the selected token changes. The token is not in the DOM while it is collapsed.
- Sidebar items have a 16px icon in a left column (key for a detected token, code for Manual decoder). They have an 8px gap and
  the text in the right column, aligned with the first line. Manual decoder has only its title.
- The inspector has two parts. The top (`.inspector-top`: the token heading and metadata, the status badges and the
  Decoded and Claims tabs, with the divider under them) never scrolls and keeps its size and look. The body below the
  tabs (`.inspector-body`) is the only part of the inspector with a scrollbar, for both tabs and for the Manual
  decoder, which uses the same component. It is a flex column with `min-height: 0`, with no `position: sticky` and no
  fixed heights. The sidebar and the footer are independent of it and stay in place. The empty states keep their own
  padding and scroll on their own (`.detail-empty`).
- Only the token list of the sidebar scrolls. The search field, the "Detected tokens" heading and Manual decoder keep
  their place, and Manual decoder stays pinned to the bottom edge. The sidebar itself has no scrollbar.
- Manual decoder is the last sidebar item, selected like a token row. It opens in the main area and uses the same
  inspector. The header reads "Manual decoder" with "Paste a JWT to decode and inspect its contents." and shows no
  token data until a decode succeeds. The tabs stay in place in both modes. Claims is disabled until a decode succeeds.
- Raw JWT is the first section of Decoded in both modes. Its header toolbar holds, from left to right, these items.
  In manual mode: Clear (ghost, trash icon) and Decode (primary). When a token exists: the clipboard countdown and
  Copy token (primary).
  Buttons are 28px high. Copying works with the section collapsed and does not toggle it. Copy token is not in the
  inspector header.
- The Raw JWT field has the shared textarea border. Keyboard focus turns the border violet. The input is trimmed before
  it is checked, and whitespace-only input counts as empty. Decode is disabled while the input is empty. Clear is
  disabled while there is nothing to clear. A failed decode shows "Invalid JWT. Check the token format and try again."
  inline. Any input change drops the decoded result. Before a valid token decodes, the Decoded tab shows only the Raw
  JWT field.
- Sidebar items show a violet inset ring on keyboard focus, and no ring after a mouse click.
- Manual mode has no History and no Token comparison, and manual tokens never join the detected list or its counter.
  The manual input and result survive switching to a detected token and back. They live in panel memory only.
- Tabs: the violet underline marks the selected tab. Keyboard focus shows a 1px inset ring in the focus colour. The
  mouse does not draw one.
- Claims: the Claim column is compact, Description is 340px on wide panels and wraps on narrow ones, and Value takes
  the rest. The time zone is shown once above the table, not after each timestamp.
- Claims lists the standard claims (iss, sub, aud, exp, iat, nbf, jti) even when the token does not set them
  ("not set"). It then lists custom claims with their values.
- Header and payload are open by default, the signature is collapsed.
- Expired tokens show "expired" in red. The payload is shown as a JSON tree.
- History is a small table of three labelled rows: Source, First seen and Last seen (timestamps use the panel's time
  zone and the timestamp table styles). The data has no timestamps per detection source, so there is one value per
  token and no invented per-source times.
- Timestamps is a table with four columns: Claim, Date and time (in the panel's time zone), Raw value (the number in
  the token, in monospace) and Relative. It has no copy buttons, because the text can be selected and copied. The raw
  value is a column of its own, so nobody needs a button to get it.
- Timestamps and History share one row (`.inspector-pair`): two equal halves side by side, each at least 440px wide.
  A narrower panel stacks them, Timestamps first. A collapsed History keeps its own height. Without History (Manual
  decoder) Timestamps takes the full width.
- Section header focus: the section clips everything outside its box, so the toggle draws its ring inside itself
  (`outline-offset: -2px`, a pill, 6px from the section edge). Never a ring that the section can cut.
- Token comparison is its own collapsible section. Its header shows "N changed · N added · N removed" once a token is
  chosen, each count in its semantic colour. Left: a compact picker (200px) listing the other tokens of the tab with
  their name and source, in the sidebar's token style. It has its own scroll above 240px. The current token is never a
  candidate. Right: a table with three columns, Claim, Compared token (the inspected token) and Selected token. Claim
  names and change marks use the semantic colours. Values are monospace. Each mark has an accessible label
  ("changed", "added", "removed"), so the kind is not carried by colour alone. Nothing else in the rows is coloured.
  With nothing chosen the result says "Choose a token to see the claims that differ.", with identical claims
  "Same claims.". Below 560px the picker is a native select and the two columns stack.
- Colours come from the existing theme tokens: changed amber (`--amber`), added green (`--green`), removed red
  (`--red`). Intentional deviation: the light-theme red is the product's error red (#b91c1c), not #DC2626. So the
  DevTools panel uses the same red as the rest of the product in both themes.

## UI consistency rules

These rules apply to every UI change in the popup, Settings and DevTools, not only to one redesign.

- Before a UI change, read this section and the "Popup and DevTools UI" section. Reuse shared components
  (`EmptyState`, the popup buttons in `@fluxuator/plugwright/ui`, `CopyButton`, `Footer`, `Icon`, `Logo`, `Chip`) and the tokens in `src/ui/theme.css`.
  Do not create a second implementation of a component that already exists.
- Spacing and type come from the shared values. Use header 8px vertical padding, 12px between major sections,
  12px before the footer divider, 13px body text, 12px secondary text and 13px semibold section headings.
- Colours are semantic tokens, in light and dark themes. They are active cyan, paused amber, disabled grey, error red,
  privacy and copy success green, JWT header cyan, payload violet and signature pink. Colour never carries
  meaning alone: every status has an icon and a text label.
- Every state keeps its approved behaviour: Waiting offers Reload page, Paused offers Resume, Disabled asks
  for explicit consent, Unsupported has no actions. Do not reintroduce removed elements.
- A change to one state must be checked against every other state and both themes. Isolated visual fixes that
  create inconsistencies elsewhere are not accepted.
- Intentional deviations (for example DevTools density) are written down here with the reason.
- Verification: render all affected states in light and dark, compare with the current popup and Settings, check
  computed dimensions, and report what was not verified. Passing unit tests alone does not prove visual
  consistency.

### Interaction

One interaction language for the whole design system. Expressive motion is reserved for the four prominent circular
Popup actions (Allow this website, Reload page, Pause scanning, Resume scanning). Everything else stays calm.

Tokens in `src/ui/theme.css`, defined once and used everywhere:

| Token                          | Value                                      | Used for                                |
| ------------------------------ | ------------------------------------------ | --------------------------------------- |
| `--duration-standard`          | 150ms                                      | Colour, border and selection changes    |
| `--duration-action`            | 180ms                                      | The circular Popup actions only         |
| `--duration-layout`            | 250ms                                      | The compact token list layout (below)   |
| `--ease-interact`              | ease-out                                   | Every interaction transition            |
| `--action-lift`                | -2px                                       | Circular action, hover                  |
| `--action-scale-hover`         | 1.07                                       | Circular action, hover                  |
| `--action-scale-pressed`       | 0.97                                       | Circular action, pressed                |
| `--elevation-action*`          | rest, hover and pressed shadows, per theme | Circular action only                    |
| `--surface-hover` / `-pressed` | a tint of `--surface` towards `--fg`       | Secondary and outline buttons           |
| `--ghost-hover` / `-pressed`   | a 7% / 14% tint of `--fg`                  | Ghost buttons and circular icon buttons |
| `--primary-hover` / `-pressed` | a deeper graphite, pressed mixes 16% black | Primary buttons                         |

The hierarchy:

- Prominent circular actions: on hover the circle moves up 2px and grows to 1.07, and its shadow deepens to
  `--elevation-action-hover`. Pressed: back to 0.97 scale with `--elevation-action-pressed`. Only the circle moves,
  never the hit area, the label or the description, so there is no flicker and no layout shift. The colour does not
  change. Keyboard focus draws the shared violet ring on the circle and does not lift it.
- Ordinary buttons (pill): colour only. Secondary and outline get a surface tint and a stronger border. Ghost gets a
  neutral tint. Primary deepens its fill. Pressed is a stronger step of the same change. No scale, no translation, no
  elevation.
- Icon buttons (Settings, Help, Copy, Edit, Delete, Refresh, Remove, Close): transparent until hovered, then a circular
  tint, stronger when pressed. Destructive hover keeps its semantic colour. No elevation, no movement.
- Inputs, selects, segmented controls, switches, navigation and dropdown options: subtle colour, border and selection
  transitions at 150ms. No scale, no vertical movement.
- Passive status indicators, decorative icons and non-interactive badges have no hover at all.
- Disabled controls have no hover or pressed change, and no transition.

Reduced motion: the circular action loses its lift and its scale, and keeps the shadow change as its feedback. The
global rule removes the other transitions, so colour feedback is immediate. Nothing else moves.

Focus: the shared violet focus ring (`:focus-visible`) is unchanged. A circular control gets a ring round the circle.

### Corner radius

The pill-based design system. Every corner radius comes from a `--radius-*` token in `src/ui/theme.css`. A component
names the token and never writes a px value. The tokens are the same in Popup, Settings and DevTools, and in both
themes.

The rule: single-line controls are pills, icon-only buttons are circles, and multiline or content containers keep a
soft rectangle. Do not turn a card, editor, table or JSON block into a pill.

| Token                   | Value  | Used by                                                                                            |
| ----------------------- | ------ | -------------------------------------------------------------------------------------------------- |
| `--radius-control`      | 9999px | Buttons (all variants, compact DevTools too), single-line inputs, search fields, selects           |
| `--radius-icon`         | 50%    | Icon-only buttons (Settings, Help, Remove, Copy, Refresh, Clear, Close, disclosure), radio buttons |
| `--radius-keycap`       | 6px    | Keyboard keycaps                                                                                   |
| `--radius-segment`      | 9999px | Segmented control track (Appearance)                                                               |
| `--radius-segment-item` | 9999px | Segmented control item                                                                             |
| `--radius-pill`         | 9999px | Count badges (`CountBadge`, Detected tokens), status badges, toggle tracks, chips                  |
| `--radius-editor`       | 12px   | Textarea and the Raw JWT editor (multiline)                                                        |
| `--radius-token`        | 12px   | Token cards in Popup and DevTools                                                                  |
| `--radius-section`      | 12px   | Collapsible inspector sections, the site status panel, the diagnostics preview                     |
| `--radius-popover`      | 12px   | Help popovers and dropdown panels                                                                  |
| `--radius-card`         | 16px   | Settings cards                                                                                     |
| `--radius-inline`       | 4px    | Inline code and text links (not in the table of the design brief, kept small on purpose)           |

Not tokens, on purpose:

- The status dot and the toggle knob are circles (`50%`). They are shapes, not buttons.
- The scrollbar thumb keeps 3px, because it is not a control.
- The in-page copy toast (`src/background/copy.ts`) is injected with inline styles and cannot read the stylesheet. It
  uses 12px, the value of `--radius-popover`. Change it by hand if that token moves.

Focus follows the shape. The global `:focus-visible` outline is drawn on the border box. A pill gets a pill ring and
a circle gets a circle ring. Multiline editors keep their rounded rectangle. Form controls use the violet border (see
"Form controls, focus and validation").

Count badges: an ordinary count sits in a neutral `CountBadge` beside its title (Allowed websites, Related hosts,
Detected tokens). It is never written as "(n)" text. Status colours stay on status badges.

### Help icons and contextual help

One Help icon, `HelpIcon` (`@fluxuator/plugwright/ui`), in two sizes. Section help is 18px and sits at the right of a
section heading. Inline help is 16px and sits 6px to 8px after the label or count it explains. Both use the same
circle-help glyph at a 1.75px stroke. The colour is `--help-icon` (hover `--help-icon-hover`), never the text colour,
cyan or violet, and no opacity. The icon is drawn inside `HelpPopover`'s trigger, which is a 24px minimum hit area with
no border or permanent background. Hover adds a `--surface` background, and focus uses the shared focus ring.

`HelpPopover` (`@fluxuator/plugwright/ui`) is the one contextual popover:

- 320px wide, 12px radius (`--radius-popover`), 12px padding, 13px body text at a 1.5 line height. The heading is
  13px semibold and has a Close button.
- Opens on click, not on hover. Escape and a click outside close it, and focus moves to Close when it has a heading.
- In Settings it is fixed to the viewport. Its right edge stays on the trigger's right edge, it is kept 8px inside
  both viewport edges. It opens above the trigger when there is no room below.
- The popup uses a sheet that fills the popup width. A popup text link ("How to find related hosts") keeps its link
  look and its small help glyph. This is because it is a text link, not an icon button.

Settings help, with its headings and placement:

| Where                                                  | Heading             | Size    |
| ------------------------------------------------------ | ------------------- | ------- |
| Allowed websites card, next to the title               | Allowed websites    | Section |
| Related hosts count row, after the count               | Related hosts       | Inline  |
| Port range hint under the Add field, after the example | Port range shortcut | Inline  |

Keep help icons for explanations a user cannot get from the control itself. Self-explanatory controls get none.

### Popup state action

Popup states use one circular visual, `PopupStateAction` in `@fluxuator/plugwright/ui`. Its visual is passed in: an icon, or
the radar (`TokenRadar`). The popup states that use it:

| State               | Visual                     | Label                  | Action               |
| ------------------- | -------------------------- | ---------------------- | -------------------- |
| Tokens detected     | Animated radar, markers    | Pause scanning         | Pause scanning       |
| Scanning, no tokens | Animated radar             | Waiting for JWT tokens | Pause scanning       |
| Paused, no tokens   | Static radar               | Scanning off           | Resume scanning      |
| Paused, with tokens | Static radar, with markers | Resume scanning        | Resume scanning      |
| Website not allowed | Shield plus, passive       | Website not allowed    | None (bottom button) |
| Reload required     | Reload, passive            | Almost ready           | None (bottom button) |
| Unsupported page    | Globe, passive             | Unsupported page       | None                 |

- Pause and resume (Popup). Pausing stops detection only. It never changes which screen the Popup shows:
  - A site with tokens keeps the token list. The list is not dimmed, blurred, hidden or disabled. Copy, Remove, the
    clipboard countdown and Auto-clear work as before. The "Detected tokens" heading, the counter and the DevTools
    block stay the same. The DevTools panel keeps listing and decoding the tokens. Expiry, retention and the clipboard
    cleanup run as before.
  - The radar action changes in place: the beam and the marker pulses stop, the markers stay where they are, the
    label becomes "Resume scanning" and the glyph on hover or focus becomes Play (white). The radar face is slightly
    less luminous and shows no extra symbol. Resuming starts the beam again.
  - The website status changes from "Scanning on" to "Scanning off" (amber, pause icon). It is the same row.
  - A site without tokens keeps its screen too. The radar stops, and the label, the action and the description
    change to "Scanning off", "Resume scanning" and the paused text. The related hosts hint stays.
  - The radar, the website row and the footer keep their positions. There is no placeholder and no extra height.
    A label of another width may move the radar by a fraction of a pixel (centring), which is not visible.
  - A paused site never shows "Reload required": it is not read, so a reload would not help.
  - The toolbar icon shows the paused radar (amber disc with two white pause bars) and Quick Copy still follows the
    rule for sites that are not monitored.
- Every circle is 60px (`--state-circle-size`), the radar included. There is no compact variant. The circle is fully
  rounded and uses the graphite `--primary` colour (the radar brings its own navy).
- The circle and the label are one button, so one Tab stop covers both. The label is centred under the circle at 13px
  and 600 weight, 16px below the circle. The label area keeps the size of the longer text, so hovering does not move
  anything.
- Hover or keyboard focus shows the action. On the radar a pause or play glyph fades in over it. Where the label
  is a status (Waiting, Paused), the action text replaces it in the same place. The label never disappears. The
  glyph is solid white and about 18.5px high on the 60px circle (30.8%), centred on its own drawn shape.
  A black veil at 18% dims the radar under it. The radar rings, beam
  and markers stay visible. The accessible name is "label: action", so the visible text is part of it (WCAG 2.5.3).
- Glyph sizes on the 60px circle: Shield plus and Reload draw about 27px high (a 36px box), Pause and Play 30.8% of the
  circle height. Sizes are set on
  the drawn shape (the SVG box is larger for the shield and reload, to leave room for the icon's own padding).
  The circle never changes size.
- Hover and keyboard focus: the circle rises 2px and grows to 1.07, and its shadow deepens to the hover value, over
  180ms ease-out.
  Pressed: back to the resting position with the pressed shadow. The colour, the opacity and the icon do not change,
  so the button never looks lighter or faded. Only the circle moves, never the label, and nothing else shifts.
- Reduced motion: the rise is removed. The shadow change stays, so hover and press still show feedback.
- Focus shows the shared circular focus ring round the circle (the label is not ringed).
- Elevation: subtle, on interactive circles only. Light: 0 2px 6px at 16% black by default, 0 4px 10px at 20% on hover,
  0 1px 2px at 12% when pressed. Dark: 30%, 40% and 20%. These are the `--elevation-action*` tokens in
  `src/ui/theme.css`. No scaling, bouncing or glow.
- A passive circle (Unsupported page, Website not allowed, Reload required) uses the same size on a neutral surface.
  It has no elevation, no hover and no action. It is a div, not a button.
- The two onboarding steps keep their progress indicator (numbered circles, the connecting line, the check mark) and
  the same circle position. Their primary action is a full-width pill in the shared bottom action area
  (`BottomActions`, `.popup-actions`). It is directly above the footer, outside any scrolling content, graphite primary,
  with at most one secondary button under it. Each state keeps its natural height.

### Token radar

`TokenRadar` in `src/ui/token-radar.tsx` is the JWT Radar brand visual. It is presentation only: it reads the token
list it is given and never detects anything.

- Square `viewBox` 0 0 112 112, so it scales to the 60px circle. Navy circle `#141C28`, three rings and
  crosshair lines in `#64748B`, a cyan beam `#22D3EE` with a translucent trailing sector. Markers use the brand palette
  `#22D3EE`, `#F472B6` and `#A78BFA`. Colour is a decorative identifier, never a validity signal.
- Only the beam and its sector rotate: a clockwise CSS rotation of 3s per turn, no JavaScript timers, no canvas.
  Rings and markers stay still.
- One marker per token, in the popup and in the paused state. Markers are placed from a hash of the token's
  fingerprint (a SHA-256 prefix), never from the token itself. The token is never written into the markup.
- Position rule: a token starts at its hashed angle and radius (band 17 to 38 units from the centre). If a marker is
  already there, the next candidate is tried. A token keeps its place when other tokens come or go, unless an earlier
  token sits on its spot.
- At most 12 markers. With more tokens, 11 markers and a "+N" chip at the centre. The exact count stays in the
  "Detected tokens" counter.
- Live behaviour: a new token fades in (260ms). A repeated detection rings its marker once (700ms, keyed by the last
  seen time). A removed token loses its marker. An expired token turns grey. Paused monitoring stops the beam and mutes it to half
  opacity, and the markers stay.
- Expired tokens: the radar draws every detected token, also the ones the list hides. An active token keeps its
  brand colour. An expired (inactive) token is a still grey marker (`--radar-inactive`, 55% opacity) with no glow, no
  pulse and no ring, so a reader sees at once which dots are live. A token that expires turns grey in place. The marker
  count can be higher than the "Detected tokens" counter while "Hide expired tokens" is on. Markers are placed in
  list order, so the 12-marker cap and the "+N" chip count grey markers too.
- Reduced motion: the global rule removes the sweep and the marker animations. The radar is then static (the beam
  stands still at half opacity) but still shows the markers.
- Marker pulse: while the beam crosses a marker's angle, that marker brightens (about 1.5x) and swells to 1.2x.
  It sends out one thin ring that grows to 2x and fades, then settles within a fifth of a turn. The beam's own clock
  drives the pulse. The beam and every marker get `--radar-sweep-delay` from the same wall clock.
  So a pulse starts at the instant the beam is on its marker. This is true however late the radar or the marker appeared (`sweepPhaseMs`,
  with the marker angle from `angleAround`). Nothing pulses at random. A paused radar draws no pulses.
- Tactile rim: the radar looks slightly embedded in its surface. A thin recessed rim outside (`--radar-rim`), soft
  inset shadows and a faint inner highlight on a pseudo-element above the radar (`--radar-rim-inset`), and a small soft
  drop shadow (`--radar-drop`). Light and dark have their own rim values. Hover lifts it with the shared elevation.
- Hover and focus: the radar background darkens (`--radar-bg-engaged`) and the overlay icon appears. The radar tokens
  are `--radar-bg`, `--radar-chip` and `--radar-chip-text`, the same in both themes.
- Tooltips: the visible label and the action text are the tooltip, so the control has no native `title`.

### Remove token

Each detected token in the popup and in the DevTools sidebar has a Remove button (`RemoveButton`,
`@fluxuator/plugwright/ui`). It is a sibling of the copy control, never inside it.

- Popup: the right segment of the action pill (see "Token actions"). Tooltip "Remove
  detected token", accessible name "Remove detected token" plus the card's name.
- DevTools: the 24px corner button, accessible name and tooltip "Remove token". The text column leaves 32px on the right.
- Neutral colour by default, the destructive colour (`--color-error`) on hover, never a permanently red button.
- No confirmation. Removal removes only that tab's detection record, from JWT Radar's cache. It does not invalidate or
  revoke the token on the website. The site stays allowed and monitored, the token is not blacklisted, and it can be
  detected again later. A pending clipboard cleanup is not cancelled.
- In DevTools, removing the selected token selects the next one, or shows the empty state when none is left.

### Expired tokens

Expiry is shown on every token, in the popup and in DevTools. The Popup can hide them, and the preference is "Hide
expired tokens" in Settings (on by default). It changes what the popup shows and nothing else.

- With the preference on, the popup lists tokens that are valid and tokens without an exp claim. Expired ones are
  hidden. A text action under the list (`.expired-toggle`, a link with a chevron, inside the scrolling list) says
  "Show 1 expired token" or "Show 3 expired tokens". Shown, it reads "Hide expired tokens". The count in the section
  heading counts the rows on screen.
- The shown state is temporary. Closing and reopening the popup hides expired tokens again, and the preference is not
  changed.
- When every token is expired, the list shows a compact empty state. It has "No active tokens" with "All detected tokens
  have expired." and the toggle below it. The Waiting state is not used then.
  With no tokens detected at all, the Waiting or Idle state is used, as before.
- A token whose exp claim passes while the popup is open is hidden at that moment. The popup sleeps until the next exp
  claim. No polling runs.
- One rule decides the visible set (`visibleTokens` in `src/lib/visible-tokens.ts`). The popup list, the "Detected
  tokens" count, the toolbar count badge, the radar markers and the Quick Copy shortcut all use it. So they always
  agree. The toolbar redraws when the next token expires (an `alarms` alarm per tab), so the count follows the clock.
  The toolbar icon state still looks at every token, so a tab whose tokens all expired shows the expired icon.
- DevTools always lists expired tokens, with the Expired badge, and the preference does not affect it.
- Nothing is removed because a token expired. Retention, detection and the clipboard are unchanged.

### Form controls, focus and validation

- One input family: `input` (text, search, no type) and `textarea` share one border (1px `--border`). Single-line inputs are pills (`--radius-control`), textareas and the Raw JWT editor have 12px corners (`--radius-editor`). They share `--bg`
  background, `--fg` text, 13px text (12px in monospace editors) and the same hover border (`--border-strong`). Regular
  inputs keep 32px height, the Raw JWT editor keeps its 88px height. Sizes differ, the look does not.
- Focus: one ring colour, `--focus-ring` (violet), 2px outline with a 2px offset from the global `:focus-visible` rule.
  Form controls show focus with the violet border and no outline, so there is one indicator. Components do not
  override focus, so a new control gets the same ring for free. The ring is 3:1 against the panel and the page.
- Invalid: `aria-invalid="true"` turns the border `--color-error`. The message is `FieldError` (`@fluxuator/plugwright/ui`):
  a 14px alert icon and error text, 6px under the field, no fill, no border, no pill. The field points at it with
  `aria-describedby`. A status badge is never used for form validation.
- Disabled: muted text on `--surface`, a `--border` border, and a not-allowed cursor, for inputs and buttons alike.
- Raw JWT colours only text with the JWT shape (three base64url segments). Any other text stays in the neutral text
  colour, so arbitrary input is never coloured as a token. Shape only: nothing is decoded or fixed for colouring.
- Validation clears when the input changes, and a decoded result from an old input is dropped at the same time.
- DevTools waiting state (monitoring on, no tokens, website allowed): the popup's Reload page action, a secondary
  button, reloads only the inspected page through `chrome.tabs.reload`. No other permission is needed.

### Toolbar actions, feedback and countdown

- Compact toolbar button: `.button.compact`, 28px high, 10px side padding, 12px medium text, 4px between icon and
  label, 14px icon, a pill (`--radius-control`), one 1px border. Clear, Decode and Copy token use it in both inspector modes. It is the
  only compact size. Standalone buttons keep their own size.
- Variants only change the look. Decode is primary and Clear is ghost. Copy token is primary in detected mode (no Decode
  there) and secondary in Manual decoder.
- The Raw JWT header is two groups: editing (Clear, Decode) and clipboard (Auto-clear, countdown, Copy token). A 1px
  divider sits between them. It shows only when both groups are present.
- A label that changes (Copy token, Copied, Copy failed) keeps one width. Every label is laid out in one cell, sized by
  the longest. Only the current one is visible. The button never moves its neighbours.
- Feedback belongs to its token. "Copied" and "Copy failed" show only for the text that was copied, and disappear when
  the text changes. Pasting, decoding and switching never show a confirmation.
- Countdown: a 28px ring in the toolbar (32px in the popup card), with a clipboard icon and "Auto-clear" in muted text
  beside it. Its tooltip says the time left is the time before the copied token is cleared from the clipboard. Times are
  shown as 59s, 1:00, 9:59 (never 10:00 or more, the formatter caps at 9:59). Values of a minute or more are set smaller so they stay inside the ring. The number
  is never truncated and the toolbar height does not change while it counts down.
- Focus clearance: the section header has 6px above and below the buttons. The 2px focus ring with its 2px offset
  fits inside that space, so nothing is clipped.

### Clipboard operation and workflow feedback

- The clipboard cleanup is one global operation in the background: one pending record (fingerprint, deadline, origin,
  copy identity), one timer. Switching views, pasting, decoding, editing or clearing Manual decoder never starts,
  restarts or cancels it. Hiding a countdown is a presentation decision only.
- A copy is identified by its copy identity, created by the Copy token action. Feedback is shown only to the view that
  owns that copy. Detected tokens own copies made from the detected list. Manual decoder owns only its own explicit
  Copy token in the current workflow. Matching a token's fingerprint alone is never enough.
- Manual decoder drops its identity when its input changes, on Clear, and when the view is left. Coming back shows no
  countdown or confirmation from the last visit.
- Toolbar states, right-aligned. First, the active countdown ("Auto-clear", ring, Copy token). Then, once the clipboard was
  actually cleared (the write succeeded), the toolbar shows "Clipboard cleared". It has a 14px check-circle in the
  success colour and shows for 2 seconds in place of the countdown group. Then the default, Copy token alone.
  Reaching zero is not enough: the confirmation waits for the cleared result. Skipped or failed cleanups show nothing.
- The cleared result holds the fingerprint and the copy identity, never the token. It is written only after the write
  succeeded.
- Copy token stays on the right edge in every state, so its position never changes. The countdown text is centred on its
  glyphs (cap height and baseline), not on the line box.

## Options page

- Allowed sites: one row per origin from `chrome.permissions.getAll()`, with a Revoke button.
- Clear all cached tokens.
- Preferences include "Hide expired tokens" (on by default). It hides expired tokens in the popup only: DevTools
  always lists them, and retention, detection and clipboard behaviour do not change.
- Short text: what is read, why, and that nothing leaves the browser. Link to PRIVACY.md.
- Bottom of the page, in this order: Support & diagnostics, Privacy assurance (the trust block), the Ko-fi row, then
  the footer.
- Support & diagnostics: a card as wide as the trust block (680px), centred, with the same card styles as the other
  cards. Title with the help icon, then the hint "Having trouble with JWT Radar? Include a diagnostic report when
  reporting an issue or contacting support.". Three secondary buttons, centred in the card, in this order. Each is 36px high with a 14px icon.
  The gap is 8px. They wrap onto a new line on narrow screens. The buttons are "Copy diagnostics" (clipboard icon), "Report an issue" and "Contact support"
  (mail icon). "Report an issue" has the GitHub mark, then the external-link mark. It opens the repository's new issue
  form in a new tab.
  The buttons sit 12px below the hint. The title, the hints, the report preview and the privacy line stay left-aligned.
  Copy diagnostics opens a preview of the exact report (12px monospace, 18px line height, max 240px tall, scrolls,
  focusable). Under it is one action row, 12px below the preview, that wraps on narrow screens. On the right: "Cancel",
  then "Copy report" (primary), so the primary action is last. On the left: the result. It is a polite live region that is
  always in the row and always as tall as the buttons, so a result appearing never moves anything. A successful copy
  shows the check icon (14px) and "Report copied" in the same green as the Popup copy confirmation
  (`--color-copy-success`, 12px, medium weight, 6px gap). Also "Cancel" becomes "Close" (same width). A failed copy
  shows the message in the error colour and keeps the preview. A last line with the shield icon says that nothing is
  sent automatically. The report is built from an allowlist of fields (see `src/lib/diagnostics.ts`). Contact
  support opens a pre-addressed email with a fixed subject and no report attached, or the contact page while no
  support address is configured. A divider (1px border colour) separates the buttons from the privacy line below, which
  keeps its green shield. There is no empty line between the buttons and the divider. This section is not in the popup.
- Footer links, centred, one row of 12px muted text links: Website (the JWT Radar project page, not the site's home
  page), Privacy policy. Each opens in a new tab. A link is hidden while its address is not configured.
  The repository is not in this footer: it is in the header.
- Header: the logo, the title and the tagline on the left. On the right, on one line and centred vertically, the
  version (13px muted) then the GitHub mark (20px, muted), 14px apart. The mark has the tooltip and accessible name
  "View on GitHub". It has no border or background. It has a subtle hover to the foreground colour and the violet
  focus ring. It is
  the shared `GitHubLink` component, the same URL as the other places.
- Popup and DevTools footer: the GitHub mark (16px, muted) after the version, from the same `GitHubLink` component,
  labelled "View source on GitHub".

## Errors and edge cases

- Service worker asleep: state is in `chrome.storage.session`, so nothing is lost when it restarts.
- Permission revoked while open: background unregisters listeners and content scripts, icon goes grey.
- Clipboard fails (for example, no focus in offscreen): badge shows an error mark, the panel still works.
- Malformed tokens: dropped by the detection rules above, never shown.
- A page with many tokens: the list is capped at 20 per tab, oldest dropped.

## Testing

- Vitest specs next to the code (`*.spec.ts`, UI specs `*.spec.tsx` with Preact Testing Library): `lib/jwt.spec.ts` covers detection (valid, invalid,
  `eyJ` false positives), base64url edge cases, claim dates, and expiry. Dates in
  tests come from Temporal, not `Date`.
- Permission-state logic (per-tab state table above) is a pure function with a spec.
- Manual checklist. Load the unpacked extension from `chrome://extensions`. Then do these steps:
  allow a site, check the icon colours, copy, check the DevTools tab and revoke.
  Then check that the icon goes grey and the content script stops.
- Spike first: check that `Authorization` is visible in `onBeforeSendHeaders` for
  an MV3 extension without `extraHeaders`, and that the offscreen clipboard write works.
  If either fails, the design changes before any other code is written.

## Decisions made by me (change any of these)

- TypeScript, pnpm, Vitest. Preact 11 for the popup, Settings and DevTools panel pages (the
  service worker, content scripts, offscreen document and `lib/` stay framework-free). No
  bundler beyond what the build needs.
- `temporal-polyfill` is the one runtime dependency, for dates (team rule).
- No signature verification.
- Per-site permission is requested only from the popup, after a user click.
- Tokens are never persisted outside `chrome.storage.session`.

## Open questions for the user

- Name: JWT Radar (decided).
- Where the coloured icon should come from: a simple key glyph, or your brand.

## Left to the builder

- Icon artwork, exact colours, layout details.
- Build tool choice within the constraints above.
- Exact error text.
