---
name: JWT Radar
description: A calm, pill-soft instrument for finding, copying and decoding JWTs on sites the user allows.
colors:
  graphite: '#1e293b'
  graphite-hover: '#334155'
  paper: '#f7f7f8'
  panel: '#ffffff'
  surface: '#f4f4f5'
  ink: '#18181b'
  muted-ink: '#62626c'
  hairline: '#e4e4e7'
  hairline-strong: '#a1a1aa'
  active-cyan: '#0e7490'
  inspect-violet: '#7c3aed'
  support-pink: '#db2777'
  consent-green: '#15803d'
  caution-amber: '#b45309'
  error-red: '#b91c1c'
  radar-navy: '#141c28'
  beam-cyan: '#22d3ee'
  marker-pink: '#f472b6'
  marker-violet: '#a78bfa'
typography:
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: '14px'
    fontWeight: 600
  heading:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: '13px'
    fontWeight: 600
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: '13px'
    fontWeight: 400
    lineHeight: 1.5
  secondary:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: '12px'
    fontWeight: 400
    lineHeight: '16px'
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: '11px'
    fontWeight: 500
  mono:
    fontFamily: 'ui-monospace, Menlo, monospace'
    fontSize: '12px'
    fontWeight: 400
rounded:
  control: '9999px'
  icon: '50%'
  keycap: '6px'
  editor: '12px'
  token: '12px'
  section: '12px'
  popover: '12px'
  card: '16px'
  inline: '4px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
components:
  button-primary:
    backgroundColor: '{colors.graphite}'
    textColor: '#ffffff'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '32px'
  button-primary-hover:
    backgroundColor: '{colors.graphite-hover}'
  button-secondary:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    rounded: '{rounded.control}'
    padding: '0 16px'
    height: '32px'
  button-compact:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    rounded: '{rounded.control}'
    padding: '0 10px'
    height: '28px'
  input:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    rounded: '{rounded.control}'
    height: '32px'
  editor:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    rounded: '{rounded.editor}'
    height: '88px'
  token-card:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.ink}'
    rounded: '{rounded.token}'
    padding: '8px 12px'
  status-badge:
    backgroundColor: '#f1f3f5'
    textColor: '#52525b'
    rounded: '{rounded.control}'
    padding: '0 8px'
    height: '22px'
  settings-card:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.ink}'
    rounded: '{rounded.card}'
    padding: '16px'
  state-circle:
    backgroundColor: '{colors.graphite}'
    rounded: '{rounded.icon}'
    size: '60px'
---

# Design System: JWT Radar

## Overview

**Creative North Star: "The Quiet Instrument"**

JWT Radar is a small measuring instrument that lives next to the site being tested. Its surfaces are neutral and flat,
its forms are soft pills, and its single expressive object is the navy radar. Two supporting ideas sit under that
North Star. First, a consent ledger: every status carries an icon and a word, and nothing is hidden or implied.
Second, a pocket radar: the cyan beam and the pink, violet and cyan markers are the brand's only playful voice, and
they appear only where tokens are found.

The mood is calm, exact and pill-soft. Popup, Settings and DevTools panel are one product with one set of tokens.
Colour carries status, never decoration, and colour never carries meaning alone. The popup and the panel are
dense by need (320px popup, 600px height limit), so density is solved with strict rhythm, not with ornament.

**Key Characteristics:**

- Neutral graphite and zinc surfaces; accents each have one job.
- Pills for single-line controls, circles for icon buttons, soft rectangles for content.
- Flat with 1px borders; shadow only on the four circular popup actions and the radar rim.
- Interaction is colour-only, except the four circular popup actions, which lift and scale.
- Light and dark themes share one layout and one semantic token set.

## Colors

A neutral zinc and graphite base, with a small set of semantic accents that each do one job.

### Primary

- **Graphite** (#1e293b light, #cbd5e1 dark): primary buttons and circular state actions. Hover #334155 (light) and
  #e2e8f0 (dark); pressed mixes 16% black into the fill. Primary text on it is white in light, #1e293b in dark.

### Neutral

- **Paper** (#f7f7f8 light, #18181b dark): page and input background.
- **Panel** (#ffffff light, #232327 dark): cards and token cards. The popup surface is white in light, #18181b in dark.
- **Surface** (#f4f4f5 light, #27272a dark): secondary buttons, site row, passive state circles.
- **Ink** (#18181b light, #fafafa dark): text. **Muted Ink** (#62626c light, #b0b0ba dark): secondary text.
- **Hairline** (#e4e4e7 light, #3f3f46 dark) for 1px borders; **Hairline Strong** (#a1a1aa light, #71717a dark) on hover.

### Accents (light value, dark value)

- **Active Cyan** (#0e7490, #22d3ee): scanning on, JWT header part.
- **Inspect Violet** (#7c3aed, #a78bfa): DevTools accent, payload part and the one focus ring colour.
- **Support Pink** (#db2777, #f472b6): support and signature part.
- **Consent Green** (#15803d, #4ade80): privacy, copy success, completed steps.
- **Caution Amber** (#b45309, #fbbf24): not allowed, paused, reload required, expiring soon.
- **Error Red** (#b91c1c, #f87171): errors, expired tokens, destructive hover.

### Brand (same in both themes)

- **Radar Navy** (#141c28): the radar face. Beam #22d3ee, rings #64748b, markers #22d3ee, #f472b6, #a78bfa.

### Named Rules

**The One Job Rule.** Each accent has one meaning (cyan active, amber paused or pending, green success, red error,
violet focus and inspection). Never reuse an accent for decoration. The one
exception is the source labels (`--source-*-fg`): they use their own tints to show where a token was found, and always
carry a text label.

**The Never Alone Rule.** Colour never carries meaning alone. Every status has an icon and a text label, and the
palette is checked for colour-blind separation (`src/ui/colorblind.spec.ts`).

**The Semantic Token Rule.** Components use the `--color-*` roles from `src/ui/theme.css`, never a raw palette value.
Text is at least 4.5:1, icons and meaningful graphics at least 3:1.

## Typography

**UI Font:** the system stack (`system-ui, -apple-system, 'Segoe UI', sans-serif`). **Mono:** `ui-monospace, Menlo, monospace`
for raw tokens, fingerprints and claim values.

The type is small and quiet on purpose: 13px is the body size and 11px to 12px carries metadata. No webfont is loaded.

### Hierarchy

- **Title** (600, 14px): popup state titles and header title (15px in the header).
- **Heading** (600, 13px): section headings, state labels.
- **Body** (400, 13px, 1.5): descriptions. Setting rows use 13px.
- **Secondary** (400, 12px, 16px line): hints, hostnames, helper text, muted.
- **Label** (500, 11px): status badges, source labels, expiry, keycaps.
- **Mono** (12px; 11px for fingerprints): raw JWT, JSON tree, claim values. Countdown numbers use tabular numerals.

### Named Rules

**The No Webfont Rule.** The extension ships no font files; the system stack is the brand.

## Layout

The popup is 320px wide with 12px side padding and grows with its content up to Chrome's 600px limit; only the token
list scrolls. Spacing comes from `--space-xs` 4, `--space-sm` 8, `--space-md` 12, `--space-lg` 16. Header has 8px
vertical padding, sections are 12px apart, and the last action sits 12px above the footer divider in every state.
The DevTools panel is a two-pane inspector (sidebar list, detail area) that scrolls only in its body. Settings uses
cards in a centred column (support and trust blocks 680px wide).

Every popup state is built from the same parts: Header, SiteStatusBar, PopupStateAction (60px circle), BottomActions
and Footer. A new state reuses them and adds no spacing of its own. Layout must not shift: reserved space for
feedback, fixed card heights, fixed action pill size.

## Elevation & Depth

Flat. Depth comes from tonal surfaces (paper, panel, surface) and 1px hairlines, not shadows.

**Shadow Vocabulary**

- Circular popup actions rest: `0 2px 6px rgba(0,0,0,0.16)` light, 0.3 dark.
- Hover: `0 7px 16px rgba(0,0,0,0.22), 0 2px 4px rgba(0,0,0,0.08)`. Pressed: `0 1px 3px rgba(0,0,0,0.15)`.
- Radar rim: a thin recessed edge plus small inset shadows, so the radar sits slightly in its surface.
- Ambient `--shadow` (`0 1px 3px rgba(0,0,0,0.06)`) is a minimal hairline lift, used sparingly.

### Named Rules

**The One Lifted Object Rule.** Only the four circular popup actions (Allow this website, Reload page, Pause scanning,
Resume scanning) and the radar rim carry elevation. Cards, buttons and inputs stay flat.

## Shapes

A pill-based system. Single-line controls are pills (`--radius-control`, 9999px), icon-only buttons are circles
(`--radius-icon`, 50%), multiline or content containers are soft rectangles (12px editors, token cards, sections and
popovers; 16px Settings cards). Keycaps are 6px and inline code 4px. A component never writes a px radius. Never turn
a card, editor, table or JSON block into a pill, and never add a rectangular control radius. Focus rings follow the
shape of the control.

## Components

### Buttons

Calm pills, 32px high in popup and DevTools (36px in Settings), 13px text, 6px icon gap. Primary is graphite with white
text; secondary and outline are `--surface` with a 1px hairline; ghost is transparent. Hover changes colour only
(surface tint plus stronger border, ghost 7% tint, primary deepens); pressed is a stronger step. Disabled has no
hover and no transition. The compact toolbar button is 28px high, 10px side padding, 12px medium text, 14px icon.

### Circular state action

The single expressive control: 60px graphite circle (radar brings its own navy) with a 13px, 600 label 16px below. On
hover or focus the circle rises 2px and scales 1.07 over 180ms ease-out; pressed returns to 0.97 scale. Only the
circle moves. Passive circles (not allowed, reload, unsupported) use `--surface` with a `--muted` icon, no elevation,
no hover.

### Token card

Three single-line rows (source, identifier, expiry), each 16px with a 12px icon, plus one 88x32 segmented action pill
(Copy and Remove). Panel fill, 1px hairline, 12px radius, no hover change on the card. Copy grows over the pill for the
auto-clear countdown (ring turns green, amber for the last 30 seconds, red for the last 10). Remove turns error red
on hover only.

### Inputs

Single-line inputs are pills, 32px high, `--paper` background, 1px hairline, hover border `--border-strong`. Multiline
editors use 12px corners. Focus is a violet border with no outline. Invalid sets the border to error red and shows a
`FieldError` (alert icon plus text) 6px below. Disabled is muted text on surface.

### Status badges and chips

22px high, 8px side padding, 11px medium text, 12px icon. Soft tint with matching text, no border or shadow, no hover.
Tones: neutral, success, warning, error. A success badge only says a token decoded, never that its signature was verified.

### Site status row

One full-width informational row (not a control): globe and hostname left (12px, ellipsised), status with icon right
(11px, never wraps): Not allowed (amber), Reload required (amber), Scanning on (cyan), Scanning off (amber).

### Radar (signature)

`TokenRadar`: navy face, three rings, crosshair, a clockwise cyan beam (3s per turn) and at most 12 markers (11 and a "+N"
chip when there are more tokens) placed from a hash of the token fingerprint. Expired tokens turn grey and still. The beam stops on pause and with reduced motion.

### Help popover

320px, 12px radius, 12px padding, 13px text, opens on click, Escape and outside click close it, focus moves to Close.

## Do's and Don'ts

### Do:

- **Do** use the `--radius-*`, `--space-*`, `--duration-*` and `--color-*` tokens from `src/ui/theme.css`; docs/ui-spec.md is the spec for dimensions and states.
- **Do** keep pills for single-line controls (9999px) and circles for icon buttons (50%).
- **Do** pair every status colour with an icon and a text label.
- **Do** keep ordinary controls colour-only on hover, with `--duration-standard` (150ms) and `--ease-interact`.
- **Do** use the shared violet focus ring (2px, 2px offset), and hide it after a mouse click via `data-input`.
- **Do** reuse shared components (`EmptyState`, `Header`, `Footer`, `Icon`, `HelpPopover`) and check light and dark.
- **Do** keep card and action sizes fixed, and reserve space for feedback so nothing shifts.

### Don't:

- **Don't** add shadows, scale or lift to anything except the four circular popup actions and the radar.
- **Don't** write a literal px radius or a literal duration in a component.
- **Don't** use native `Date`, em dashes or en dashes in UI text or code.
- **Don't** use accent colours for decoration, or violet for anything but focus and inspection.
- **Don't** show a raw token in markup beyond the explicitly opened Raw JWT section, and never imply a signature was verified.
- **Don't** fix a shared component with a page-level override; fix the component or token.
- **Don't** reintroduce removed elements (for example the popup dropdown on the site row, or a permanent red remove button).
