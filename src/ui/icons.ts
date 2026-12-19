/**
 * Icon geometry as data. The Icon component draws it. Every icon is decorative (aria-hidden): the text next to it
 * or the control's accessible name carries the meaning. Colour comes from `currentColor`.
 */

export type Shape = { tag: 'path' | 'circle' | 'line' | 'polyline'; attrs: Record<string, string> }

export const SHAPES: Record<IconName, readonly Shape[]> = {
  // Keyboard: keyboard shortcuts card.
  keyboard: [
    { tag: 'path', attrs: { d: 'M2 6h20v12H2z' } },
    { tag: 'path', attrs: { d: 'M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10' } },
  ],
  // Globe: the site in the popup header.
  globe: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'path', attrs: { d: 'M3 12h18' } },
    { tag: 'path', attrs: { d: 'M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18' } },
  ],
  // Activity line: monitoring is on.
  activity: [{ tag: 'polyline', attrs: { points: '22 12 18 12 15 19 9 5 6 12 2 12' } }],
  // Radar: scanning is on. Two rings and a sweep line from the centre.
  radar: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '4.5' } },
    { tag: 'line', attrs: { x1: '12', y1: '12', x2: '18.4', y2: '5.6' } },
  ],
  // Play triangle: resume monitoring.
  play: [{ tag: 'path', attrs: { d: 'M6 3l14 9-14 9z' } }],
  // Pause bars: monitoring is paused.
  pause: [
    { tag: 'line', attrs: { x1: '9', y1: '6', x2: '9', y2: '18' } },
    { tag: 'line', attrs: { x1: '15', y1: '6', x2: '15', y2: '18' } },
  ],
  // Pause bars inside a circle: the paused empty state.
  pauseCircle: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'line', attrs: { x1: '10', y1: '9', x2: '10', y2: '15' } },
    { tag: 'line', attrs: { x1: '14', y1: '9', x2: '14', y2: '15' } },
  ],
  // Two overlapping sheets: copy token.
  copy: [
    { tag: 'path', attrs: { d: 'M8 8h11v11H8z' } },
    { tag: 'path', attrs: { d: 'M16 8V5H5v11h3' } },
  ],
  // Gear: settings button. Path from Lucide "settings" (ISC licence).
  gear: [
    {
      tag: 'path',
      attrs: {
        d: 'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z',
      },
    },
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '3' } },
  ],
  // Clock: normal expiry and pending nbf.
  clock: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'polyline', attrs: { points: '12 7 12 12 15 14' } },
  ],
  // Warning triangle: expiring soon and invalid claims.
  triangle: [
    {
      tag: 'path',
      attrs: { d: 'M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z' },
    },
    { tag: 'line', attrs: { x1: '12', y1: '9', x2: '12', y2: '13' } },
    { tag: 'line', attrs: { x1: '12', y1: '17', x2: '12.01', y2: '17' } },
  ],
  // Circle with a cross: expired.
  circleCheck: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '10' } },
    { tag: 'polyline', attrs: { points: '8.5 12.5 11 15 16 9.5' } },
  ],
  circleX: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'line', attrs: { x1: '9', y1: '9', x2: '15', y2: '15' } },
    { tag: 'line', attrs: { x1: '15', y1: '9', x2: '9', y2: '15' } },
  ],
  // Circle with a slash: not allowed.
  ban: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'line', attrs: { x1: '5.6', y1: '5.6', x2: '18.4', y2: '18.4' } },
  ],
  // Tag: the key or cookie name a token was stored under. Shape from Lucide "tag" (ISC licence).
  tag: [
    {
      tag: 'path',
      attrs: {
        d: 'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z',
      },
    },
    { tag: 'circle', attrs: { cx: '7.5', cy: '7.5', r: '.5', fill: 'currentColor' } },
  ],
  // Fingerprint: the short hash that tells tokens apart. Shape from Lucide "fingerprint" (ISC licence).
  fingerprint: [
    { tag: 'path', attrs: { d: 'M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4' } },
    { tag: 'path', attrs: { d: 'M14 13.12c0 2.38 0 6.38-1 8.88' } },
    { tag: 'path', attrs: { d: 'M17.29 21.02c.12-.6.43-2.3.5-3.02' } },
    { tag: 'path', attrs: { d: 'M2 12a10 10 0 0 1 18-6' } },
    { tag: 'path', attrs: { d: 'M2 16h.01' } },
    { tag: 'path', attrs: { d: 'M21.8 16c.2-2 .131-5.354 0-6' } },
    { tag: 'path', attrs: { d: 'M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2' } },
    { tag: 'path', attrs: { d: 'M8.65 22c.21-.66.45-1.32.57-2' } },
    { tag: 'path', attrs: { d: 'M9 6.8a6 6 0 0 1 9 5.2v2' } },
  ],
  // Circle with a bang: invalid input.
  alertCircle: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'line', attrs: { x1: '12', y1: '8', x2: '12', y2: '13' } },
    { tag: 'line', attrs: { x1: '12', y1: '16', x2: '12.01', y2: '16' } },
  ],
  // Two arrows in a circle: refresh the token list.
  refresh: [
    { tag: 'path', attrs: { d: 'M21 12a9 9 0 1 1-2.64-6.36' } },
    { tag: 'polyline', attrs: { points: '21 3 21 9 15 9' } },
  ],
  // Magnifier: filter tokens.
  search: [
    { tag: 'circle', attrs: { cx: '11', cy: '11', r: '7' } },
    { tag: 'line', attrs: { x1: '21', y1: '21', x2: '16.65', y2: '16.65' } },
  ],
  // Shield with a slash: monitoring is disabled for this site.
  shieldOff: [
    { tag: 'path', attrs: { d: 'M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6z' } },
    { tag: 'line', attrs: { x1: '4', y1: '4', x2: '20', y2: '20' } },
  ],
  // Shield with a bang: the signature was not verified.
  shieldAlert: [
    { tag: 'path', attrs: { d: 'M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6z' } },
    { tag: 'line', attrs: { x1: '12', y1: '8.5', x2: '12', y2: '13' } },
    { tag: 'line', attrs: { x1: '12', y1: '16', x2: '12.01', y2: '16' } },
  ],
  // Shield with a check: local processing (privacy).
  shieldPlus: [
    { tag: 'path', attrs: { d: 'M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6z' } },
    { tag: 'path', attrs: { d: 'M12 8.5v5' } },
    { tag: 'path', attrs: { d: 'M9.5 11h5' } },
  ],
  shieldCheck: [
    { tag: 'path', attrs: { d: 'M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6z' } },
    { tag: 'polyline', attrs: { points: '8.8 12.2 11 14.4 15.4 9.9' } },
  ],
  // Check mark: successful copy.
  check: [{ tag: 'polyline', attrs: { points: '5 12.5 9.5 17 19 7.5' } }],
  // Code brackets: DevTools and token inspection.
  code: [
    { tag: 'polyline', attrs: { points: '8 7 3 12 8 17' } },
    { tag: 'polyline', attrs: { points: '16 7 21 12 16 17' } },
    { tag: 'line', attrs: { x1: '14', y1: '5', x2: '10', y2: '19' } },
  ],
  // Key: detected token in the DevTools sidebar.
  keyRound: [
    { tag: 'path', attrs: { d: 'M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z' } },
    { tag: 'circle', attrs: { cx: '16.5', cy: '7.5', r: '.5' } },
  ],
  // Arrow out of a box: link opens in a new tab.
  external: [
    { tag: 'path', attrs: { d: 'M14 4h6v6' } },
    { tag: 'path', attrs: { d: 'M20 4 10 14' } },
    { tag: 'path', attrs: { d: 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5' } },
  ],
  // A cross: close.
  close: [
    { tag: 'line', attrs: { x1: '6', y1: '6', x2: '18', y2: '18' } },
    { tag: 'line', attrs: { x1: '18', y1: '6', x2: '6', y2: '18' } },
  ],
  // Lightbulb: a tip.
  lightbulb: [
    {
      tag: 'path',
      attrs: {
        d: 'M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5a6 6 0 0 0-12 0c0 1 .2 2.3 1.5 3.5.8.8 1.3 1.5 1.5 2.5',
      },
    },
    { tag: 'line', attrs: { x1: '9', y1: '18', x2: '15', y2: '18' } },
    { tag: 'line', attrs: { x1: '10', y1: '22', x2: '14', y2: '22' } },
  ],
  // Question mark in a circle: help.
  help: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '10' } },
    { tag: 'path', attrs: { d: 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3' } },
    { tag: 'line', attrs: { x1: '12', y1: '17', x2: '12.01', y2: '17' } },
  ],
  // GitHub mark, filled. Path from Octicons "mark-github" (MIT licence), scaled from 16 to 24 units.
  github: [
    {
      tag: 'path',
      attrs: {
        d: 'M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656',
        transform: 'scale(1.5)',
        fill: 'currentColor',
        stroke: 'none',
      },
    },
  ],
  // Trash can: remove an allowed website. Path from Lucide "trash-2" (ISC licence).
  trash2: [
    { tag: 'polyline', attrs: { points: '3 6 5 6 21 6' } },
    { tag: 'path', attrs: { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' } },
    { tag: 'line', attrs: { x1: '10', y1: '11', x2: '10', y2: '17' } },
    { tag: 'line', attrs: { x1: '14', y1: '11', x2: '14', y2: '17' } },
  ],
  // Modifier keys drawn as outlines, so they match the weight of the letter next to them in a keycap.
  // Option: the two-stroke glyph.
  optionKey: [
    { tag: 'polyline', attrs: { points: '4 7 9 7 15 17 20 17' } },
    { tag: 'line', attrs: { x1: '14', y1: '7', x2: '20', y2: '7' } },
  ],
  // Shift: a hollow up arrow.
  shiftKey: [{ tag: 'path', attrs: { d: 'M12 4 4.5 12H9v7h6v-7h4.5z' } }],
  // Control: a caret.
  controlKey: [{ tag: 'polyline', attrs: { points: '6 15 12 8 18 15' } }],
  // Command: the looped square. Path from Lucide "command" (ISC licence).
  commandKey: [
    {
      tag: 'path',
      attrs: { d: 'M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3' },
    },
  ],
  // Clipboard: copy the diagnostic report.
  clipboard: [
    { tag: 'path', attrs: { d: 'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z' } },
    { tag: 'path', attrs: { d: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2' } },
  ],
  // Clipboard with a cross: clear the copied token. Paths from Lucide "clipboard-x" (ISC licence).
  clipboardX: [
    { tag: 'path', attrs: { d: 'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z' } },
    { tag: 'path', attrs: { d: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2' } },
    { tag: 'path', attrs: { d: 'm15 11-6 6' } },
    { tag: 'path', attrs: { d: 'm9 11 6 6' } },
  ],
  // Envelope: contact support by email. Path from Lucide "mail" (ISC licence).
  mail: [
    { tag: 'path', attrs: { d: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' } },
    { tag: 'polyline', attrs: { points: '22 6 12 13 2 6' } },
  ],
  // Cylinder: Local storage source. Shape from Lucide "database" (ISC licence).
  database: [
    { tag: 'path', attrs: { d: 'M3 5a9 3 0 1 0 18 0a9 3 0 1 0-18 0' } },
    { tag: 'path', attrs: { d: 'M3 5V19A9 3 0 0 0 21 19V5' } },
    { tag: 'path', attrs: { d: 'M3 12A9 3 0 0 0 21 12' } },
  ],
  // Stacked sheets: Session storage source. Paths from Lucide "layers" (ISC licence).
  layers: [
    {
      tag: 'path',
      attrs: {
        d: 'm12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z',
      },
    },
    { tag: 'path', attrs: { d: 'm22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65' } },
    { tag: 'path', attrs: { d: 'm22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65' } },
  ],
  // Cookie: Cookies source. Paths from Lucide "cookie" (ISC licence).
  cookie: [
    { tag: 'path', attrs: { d: 'M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5' } },
    { tag: 'path', attrs: { d: 'M8.5 8.5v.01M16 15.5v.01M12 12v.01M11 17v.01M7 14v.01' } },
  ],
  // Chevrons: disclosure control (collapsed points right, expanded points down).
  chevronRight: [{ tag: 'polyline', attrs: { points: '9 18 15 12 9 6' } }],
  chevronDown: [{ tag: 'polyline', attrs: { points: '6 9 12 15 18 9' } }],
}

export type IconName =
  | 'radar'
  | 'tag'
  | 'fingerprint'
  | 'database'
  | 'layers'
  | 'cookie'
  | 'gear'
  | 'clock'
  | 'triangle'
  | 'circleCheck'
  | 'circleX'
  | 'ban'
  | 'alertCircle'
  | 'shieldCheck'
  | 'shieldPlus'
  | 'shieldOff'
  | 'shieldAlert'
  | 'refresh'
  | 'search'
  | 'check'
  | 'code'
  | 'keyRound'
  | 'external'
  | 'help'
  | 'lightbulb'
  | 'close'
  | 'github'
  | 'globe'
  | 'activity'
  | 'pause'
  | 'pauseCircle'
  | 'play'
  | 'copy'
  | 'keyboard'
  | 'trash2'
  | 'clipboard'
  | 'clipboardX'
  | 'mail'
  | 'chevronRight'
  | 'chevronDown'
  | 'optionKey'
  | 'shiftKey'
  | 'controlKey'
  | 'commandKey'
