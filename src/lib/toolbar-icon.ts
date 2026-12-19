// The Chrome toolbar icons. One radar, drawn in code at 16, 24 and 32 px, and a small mark per state.
// This file imports nothing at run time, so the service worker and `node scripts/toolbar-icons.ts` use the same
// drawing. Pixels are computed by sampling each pixel on a fine grid. No canvas is needed, so the result is the same
// everywhere and a spec can read it.
/** The two icon sets. The same as `ToolbarIconTheme`, repeated so that this file imports nothing. */
export type ToolbarIconTheme = 'light' | 'dark'

/**
 * What the toolbar can show. 'idle' is a page that is scanned and has no token yet: it draws the same radar as
 * 'waiting', which is the page that still needs a reload.
 */
export type ToolbarIconState =
  'inactive' | 'unsupported' | 'idle' | 'paused' | 'waiting' | 'active' | 'expired' | 'copied'

export type ToolbarIconSize = 16 | 24 | 32

export const TOOLBAR_ICON_SIZES: readonly ToolbarIconSize[] = [16, 24, 32]

/** Straight (not premultiplied) RGBA pixels, row by row. */
export interface ToolbarIconPixels {
  size: ToolbarIconSize
  data: Uint8ClampedArray
}

type Rgb = readonly [number, number, number]
type Point = readonly [number, number]

type Shape =
  | { kind: 'ring'; radius: number; width: number }
  | { kind: 'disc'; x: number; y: number; radius: number }
  | { kind: 'line'; points: readonly Point[]; width: number }
  /** A sector of the radar disc. The angles are in degrees clockwise from the right. */
  | { kind: 'wedge'; from: number; to: number; radius: number }

/** One shape in the paint order. `erase` makes what it covers transparent instead of painting. */
interface Layer {
  shape: Shape
  color?: Rgb
  alpha?: number
  erase?: boolean
}

interface Palette {
  /** The radar rings of a state that scans. */
  ring: Rgb
  /** The rings of a state that does not scan, and the prohibition stroke. */
  muted: Rgb
  beam: Rgb
  markers: readonly [Rgb, Rgb, Rgb]
  /** The status overlays. The same in both sets: a filled disc with a white symbol reads on any toolbar. */
  amber: Rgb
  green: Rgb
  slate: Rgb
  symbol: Rgb
}

const OVERLAY_COLORS = {
  amber: [183, 121, 31],
  green: [21, 128, 61],
  slate: [107, 114, 128],
  symbol: [255, 255, 255],
} as const

/**
 * The light set suits a light toolbar and the dark set a dark one. Both are mid tones, so the set that does not match
 * the browser toolbar (Chrome's own theme can differ from the extension's) still reads.
 */
export const TOOLBAR_PALETTES: Record<ToolbarIconTheme, Palette> = {
  light: {
    ring: [107, 124, 147],
    muted: [139, 144, 152],
    beam: [8, 145, 178],
    markers: [
      [236, 72, 153],
      [167, 139, 250],
      [6, 182, 212],
    ],
    ...OVERLAY_COLORS,
  },
  dark: {
    ring: [150, 166, 188],
    muted: [163, 168, 176],
    beam: [34, 211, 238],
    markers: [
      [244, 114, 182],
      [167, 139, 250],
      [34, 211, 238],
    ],
    ...OVERLAY_COLORS,
  },
}

/**
 * Every shape is drawn on a 32 unit canvas and scaled to the size. The radar fills 31 of the 32 units (outer ring
 * radius 14.5 and stroke 1.7), so the icon is not smaller than it has to be. A little clearance stays at the edge for
 * the antialiasing.
 */
/** Pink, violet and cyan markers. They stay in the upper and left part, away from Chrome's own badge below right. */
const MARKERS: readonly [Point, Point, Point] = [
  [8, 8],
  [7, 21],
  [22, 7],
]
/** The status overlay: a disc in the upper right, so Chrome's badge at the lower right does not cover it. */
const OVERLAY = { at: [22, 11] as Point, radius: 9, gap: 1.25 }

interface Tuning {
  /** Ring radii in px, inner first. At 32 px they are 4.5, 9.5 and 14.5. */
  rings: readonly [number, number, number]
  ringWidth: number
  beamWidth: number
  /** Share of the beam colour in the sweep sector. */
  sector: number
  markerRadius: number
  /** The thinnest stroke that stays readable at this size. */
  minStroke: number
}

/** Hand tuned per size. Strokes do not shrink in step with the canvas: a 16 px icon needs a bolder line. */
const TUNING: Record<ToolbarIconSize, Tuning> = {
  16: { rings: [2.5, 4.75, 7.25], ringWidth: 1, beamWidth: 1.5, sector: 0.2, markerRadius: 1.7, minStroke: 1.25 },
  24: { rings: [3.4, 7.1, 10.9], ringWidth: 1.4, beamWidth: 1.9, sector: 0.16, markerRadius: 2.2, minStroke: 1.5 },
  32: { rings: [4.5, 9.5, 14.5], ringWidth: 1.7, beamWidth: 2.2, sector: 0.14, markerRadius: 2.75, minStroke: 1.7 },
}

/** The static beam points at the cyan marker. */
export function restingBeamAngle(): number {
  const [x, y] = MARKERS[2]

  return (Math.atan2(y - 16, x - 16) * 180) / Math.PI
}

/** The sector behind the beam spans this many degrees. */
const SECTOR_SPAN_DEG = 45

/**
 * The symbol of each overlay, as lines and dots around the overlay centre (32 unit scale). The big Z and the small Z
 * do not touch each other, and both stay inside the disc.
 */
const SYMBOLS = {
  sleep: [
    {
      points: [
        [-5.5, -1],
        [0.5, -1],
        [-5.5, 5],
        [0.5, 5],
      ],
      width: 1.9,
    },
    {
      points: [
        [1.8, -5.5],
        [5.2, -5.5],
        [1.8, -2.5],
        [5.2, -2.5],
      ],
      width: 1.5,
    },
  ],
  pause: [
    {
      points: [
        [-2.8, -3.8],
        [-2.8, 3.8],
      ],
      width: 3.2,
    },
    {
      points: [
        [2.8, -3.8],
        [2.8, 3.8],
      ],
      width: 3.2,
    },
  ],
  check: [
    {
      points: [
        [-4.2, 0.3],
        [-1.4, 3.2],
        [4.4, -3.2],
      ],
      width: 2.8,
    },
  ],
  cross: [
    {
      points: [
        [-3.6, -3.6],
        [3.6, 3.6],
      ],
      width: 2.4,
    },
    {
      points: [
        [3.6, -3.6],
        [-3.6, 3.6],
      ],
      width: 2.4,
    },
  ],
  bang: [
    {
      points: [
        [0, -4.8],
        [0, 0.6],
      ],
      width: 3.4,
    },
  ],
} as const satisfies Record<string, readonly { points: readonly Point[]; width: number }[]>

/** The dot under the exclamation mark. */
const BANG_DOT = { at: [0, 4.2] as Point, radius: 1.7 }

/** The prohibition stroke of a website that is not allowed, in 32 unit scale. */
const PROHIBITION = { from: [6, 26] as Point, to: [26, 6] as Point, width: 2.6 }

/** What a state draws. Idle is a monitored page with no token yet, the same as waiting for the first one. */
type Glyph = 'inactive' | 'waiting' | 'active' | 'paused' | 'copied' | 'expired' | 'unsupported'

const GLYPH: Record<ToolbarIconState, Glyph> = {
  inactive: 'inactive',
  unsupported: 'unsupported',
  idle: 'waiting',
  waiting: 'waiting',
  active: 'active',
  paused: 'paused',
  copied: 'copied',
  expired: 'expired',
}

const ring = (radius: number, width: number, color: Rgb): Layer => ({ shape: { kind: 'ring', radius, width }, color })
const line = (points: readonly Point[], width: number, color?: Rgb, erase?: boolean): Layer => ({
  shape: { kind: 'line', points, width },
  color,
  erase,
})
const disc = (point: Point, radius: number, color?: Rgb, erase?: boolean): Layer => ({
  shape: { kind: 'disc', x: point[0], y: point[1], radius },
  color,
  erase,
})

/** The shapes of one icon, in paint order. */
function layersFor(
  state: ToolbarIconState,
  theme: ToolbarIconTheme,
  size: ToolbarIconSize,
  options: ToolbarIconOptions
): Layer[] {
  const palette = TOOLBAR_PALETTES[theme]
  const tuning = TUNING[size]
  const scale = size / 32
  const centre = size / 2
  const rings = tuning.rings
  const outer = rings[2]
  const glyph = GLYPH[state]
  const radar = (color: Rgb): Layer[] => rings.map((radius) => ring(radius, tuning.ringWidth, color))
  const stroke = (width: number): number => Math.max(width * scale, tuning.minStroke)
  const place = ([x, y]: Point): Point => [(OVERLAY.at[0] + x) * scale, (OVERLAY.at[1] + y) * scale]
  /**
   * A filled disc with a white symbol. The rings under the disc and a clear gap around it are cut away, so the disc
   * stands alone and the gap is transparent, not painted in a toolbar colour.
   */
  const overlay = (fill: Rgb, symbol: keyof typeof SYMBOLS, dot?: boolean): Layer[] => [
    disc(place([0, 0]), (OVERLAY.radius + OVERLAY.gap) * scale, undefined, true),
    disc(place([0, 0]), OVERLAY.radius * scale, fill),
    ...SYMBOLS[symbol].map((part) => line(part.points.map(place), stroke(part.width), palette.symbol)),
    ...(dot ? [disc(place(BANG_DOT.at), Math.max(BANG_DOT.radius * scale, tuning.minStroke / 2), palette.symbol)] : []),
  ]

  switch (glyph) {
    case 'inactive': {
      const from: Point = [PROHIBITION.from[0] * scale, PROHIBITION.from[1] * scale]
      const to: Point = [PROHIBITION.to[0] * scale, PROHIBITION.to[1] * scale]
      const width = stroke(PROHIBITION.width)

      return [
        ...radar(palette.muted),
        line([from, to], width + OVERLAY.gap * scale * 2, undefined, true),
        line([from, to], width, palette.ring),
      ]
    }
    case 'unsupported':
      return [...radar(palette.muted), ...overlay(palette.slate, 'cross')]
    case 'paused':
      return [
        ...radar(palette.muted),
        ...overlay(palette.amber, options.pausedMark ?? (size === 16 ? 'pause' : 'sleep')),
      ]
    case 'copied':
      return [...radar(palette.ring), ...overlay(palette.green, 'check')]
    case 'expired':
      return [...radar(palette.ring), ...overlay(palette.amber, 'bang', true)]
    case 'waiting':
    case 'active': {
      const beamAngle = options.beamAngle ?? restingBeamAngle()
      const layers: Layer[] = [
        ...radar(palette.ring),
        {
          shape: { kind: 'wedge', from: beamAngle - SECTOR_SPAN_DEG, to: beamAngle, radius: outer },
          color: palette.beam,
          alpha: tuning.sector,
        },
        line(
          [
            [centre, centre],
            [
              centre + outer * Math.cos((beamAngle * Math.PI) / 180),
              centre + outer * Math.sin((beamAngle * Math.PI) / 180),
            ],
          ],
          tuning.beamWidth,
          palette.beam
        ),
      ]

      if (glyph === 'active') {
        MARKERS.forEach((point, index) => {
          layers.push(disc([point[0] * scale, point[1] * scale], tuning.markerRadius, palette.markers[index]))
        })
      }

      return layers
    }
  }
}

const SAMPLES = 6

function distanceToSegment(px: number, py: number, a: Point, b: Point): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / length))

  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy))
}

function covers(shape: Shape, px: number, py: number, centre: number): boolean {
  switch (shape.kind) {
    case 'ring':
      return Math.abs(Math.hypot(px - centre, py - centre) - shape.radius) <= shape.width / 2
    case 'disc':
      return Math.hypot(px - shape.x, py - shape.y) <= shape.radius
    case 'line': {
      const half = shape.width / 2

      return shape.points.some(
        (point, index) => distanceToSegment(px, py, point, shape.points[index + 1] ?? point) <= half
      )
    }
    case 'wedge': {
      if (Math.hypot(px - centre, py - centre) > shape.radius) {
        return false
      }

      const angle = (Math.atan2(py - centre, px - centre) * 180) / Math.PI
      const offset = (((angle - shape.from) % 360) + 360) % 360

      return offset <= shape.to - shape.from
    }
  }
}

function rasterize(layers: readonly Layer[], size: ToolbarIconSize): Uint8ClampedArray {
  const data = new Uint8ClampedArray(size * size * 4)
  const centre = size / 2
  const total = SAMPLES * SAMPLES

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let red = 0
      let green = 0
      let blue = 0
      let alpha = 0

      for (let sy = 0; sy < SAMPLES; sy += 1) {
        for (let sx = 0; sx < SAMPLES; sx += 1) {
          const px = x + (sx + 0.5) / SAMPLES
          const py = y + (sy + 0.5) / SAMPLES
          // Premultiplied colour of this sample.
          let sr = 0
          let sg = 0
          let sb = 0
          let sa = 0

          for (const layer of layers) {
            if (!covers(layer.shape, px, py, centre)) {
              continue
            }
            if (layer.erase || !layer.color) {
              sr = 0
              sg = 0
              sb = 0
              sa = 0
              continue
            }

            const opacity = layer.alpha ?? 1

            sr = layer.color[0] * opacity + sr * (1 - opacity)
            sg = layer.color[1] * opacity + sg * (1 - opacity)
            sb = layer.color[2] * opacity + sb * (1 - opacity)
            sa = opacity + sa * (1 - opacity)
          }
          red += sr
          green += sg
          blue += sb
          alpha += sa
        }
      }

      const at = (y * size + x) * 4

      if (alpha > 0) {
        data[at] = Math.round(red / alpha)
        data[at + 1] = Math.round(green / alpha)
        data[at + 2] = Math.round(blue / alpha)
        data[at + 3] = Math.round((alpha / total) * 255)
      }
    }
  }

  return data
}

export interface ToolbarIconOptions {
  /** Angle of the beam in degrees clockwise from the right. Waiting and active states only. */
  beamAngle?: number
  /** The symbol of the paused overlay: two sleep Zs, or two pause bars. By default 16 px draws the bars: two Zs do not read at that size. */
  pausedMark?: 'sleep' | 'pause'
}

/** One toolbar icon of a state, in one icon set and size. Transparent everywhere the drawing does not paint. */
export function drawToolbarIcon(
  state: ToolbarIconState,
  theme: ToolbarIconTheme,
  size: ToolbarIconSize,
  options: ToolbarIconOptions = {}
): ToolbarIconPixels {
  return { size, data: rasterize(layersFor(state, theme, size, options), size) }
}

/** All sizes of one icon. */
export function drawToolbarIcons(
  state: ToolbarIconState,
  theme: ToolbarIconTheme,
  options: ToolbarIconOptions = {}
): Record<ToolbarIconSize, ToolbarIconPixels> {
  return {
    16: drawToolbarIcon(state, theme, 16, options),
    24: drawToolbarIcon(state, theme, 24, options),
    32: drawToolbarIcon(state, theme, 32, options),
  }
}
