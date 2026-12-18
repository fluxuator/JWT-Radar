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
  /** A filled polygon, grown by `grow` so that its corners are round. */
  | { kind: 'polygon'; points: readonly Point[]; grow: number }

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
  /** The rings of a state that does not scan, and its marks. */
  muted: Rgb
  beam: Rgb
  markers: readonly [Rgb, Rgb, Rgb]
  amber: Rgb
  green: Rgb
}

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
    amber: [194, 123, 10],
    green: [23, 146, 74],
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
    amber: [251, 191, 36],
    green: [74, 222, 128],
  },
}

interface Geometry {
  /** Ring radii in px, inner first. The outer ring ends inside the canvas edge. */
  rings: readonly [number, number, number]
  ringWidth: number
  beamWidth: number
  /** Share of the beam colour in the sweep sector. */
  sector: number
  markerRadius: number
  /** Pink, violet and cyan markers. */
  markers: readonly [Point, Point, Point]
}

/**
 * Hand tuned per size. At 16 and 24 px the rings are 1px lines whose edges fall on whole pixels, so they stay crisp.
 * The 32 px geometry is the reference one: centre 16, rings 4, 8.5 and 13, marker radius 2.5.
 */
const GEOMETRY: Record<ToolbarIconSize, Geometry> = {
  16: {
    rings: [2.5, 4.5, 6.5],
    ringWidth: 1,
    beamWidth: 1.3,
    sector: 0.2,
    markerRadius: 1.5,
    markers: [
      [4.5, 4],
      [10, 11],
      [12.5, 6],
    ],
  },
  24: {
    rings: [3.5, 7.5, 11.5],
    ringWidth: 1.1,
    beamWidth: 1.7,
    sector: 0.16,
    markerRadius: 1.9,
    markers: [
      [6.75, 6],
      [15, 16.5],
      [18.75, 9],
    ],
  },
  32: {
    rings: [4, 8.5, 13],
    ringWidth: 1.5,
    beamWidth: 2,
    sector: 0.14,
    markerRadius: 2.5,
    markers: [
      [9, 8],
      [20, 22],
      [25, 12],
    ],
  },
}

/** The static beam points at the cyan marker. */
export function restingBeamAngle(): number {
  const [x, y] = GEOMETRY[32].markers[2]

  return (Math.atan2(y - 16, x - 16) * 180) / Math.PI
}

/** The sector behind the beam spans this many degrees. */
const SECTOR_SPAN_DEG = 45

interface Marks {
  /** Two Z strokes, big and small, from the lower left to the upper right. */
  sleep: readonly [readonly Point[], readonly Point[]]
  sleepWidth: readonly [number, number]
  /** The round notch that each Z cuts into the rings: centre and radius. */
  sleepNotch: readonly [{ at: Point; radius: number }, { at: Point; radius: number }]
  warning: readonly Point[]
  warningBang: { line: readonly Point[]; dot: Point; lineWidth: number; dotRadius: number }
  cross: { centre: Point; half: number; width: number }
  prohibition: { from: Point; to: Point; width: number }
  check: { points: readonly Point[]; width: number }
  /** Transparent gap between a mark and the rings under it. */
  gap: number
}

const MARKS: Record<ToolbarIconSize, Marks> = {
  16: {
    sleep: [
      [
        [5.5, 7],
        [9.5, 7],
        [5.5, 11],
        [9.5, 11],
      ],
      [
        [10.5, 2],
        [13.5, 2],
        [10.5, 5],
        [13.5, 5],
      ],
    ],
    sleepWidth: [1.4, 1.1],
    sleepNotch: [
      { at: [7.5, 9], radius: 3.4 },
      { at: [12, 3.5], radius: 2.5 },
    ],
    warning: [
      [12, 8],
      [15.2, 14.2],
      [8.8, 14.2],
    ],
    warningBang: {
      line: [
        [12, 10.4],
        [12, 11.8],
      ],
      dot: [12, 13.2],
      lineWidth: 1,
      dotRadius: 0.5,
    },
    cross: { centre: [12, 12], half: 2, width: 1.2 },
    prohibition: { from: [3, 13], to: [13, 3], width: 1.2 },
    check: {
      points: [
        [4.5, 8.5],
        [7, 11],
        [11.5, 5.5],
      ],
      width: 1.8,
    },
    gap: 1,
  },
  24: {
    sleep: [
      [
        [10, 10.5],
        [15.5, 10.5],
        [10, 16],
        [15.5, 16],
      ],
      [
        [16.5, 4],
        [20.5, 4],
        [16.5, 8],
        [20.5, 8],
      ],
    ],
    sleepWidth: [1.8, 1.5],
    sleepNotch: [
      { at: [12.75, 13.25], radius: 4.3 },
      { at: [18.5, 6], radius: 3.3 },
    ],
    warning: [
      [18, 13],
      [23.2, 22.6],
      [12.8, 22.6],
    ],
    warningBang: {
      line: [
        [18, 16.4],
        [18, 18.8],
      ],
      dot: [18, 20.8],
      lineWidth: 1.4,
      dotRadius: 0.8,
    },
    cross: { centre: [18.5, 18.5], half: 2.4, width: 1.6 },
    prohibition: { from: [4.5, 19.5], to: [19.5, 4.5], width: 1.5 },
    check: {
      points: [
        [7, 12.5],
        [10.5, 16],
        [17, 8.5],
      ],
      width: 2.2,
    },
    gap: 1,
  },
  32: {
    sleep: [
      [
        [13, 14],
        [20, 14],
        [13, 21],
        [20, 21],
      ],
      [
        [21.5, 5],
        [26.5, 5],
        [21.5, 10],
        [26.5, 10],
      ],
    ],
    sleepWidth: [2.2, 1.8],
    sleepNotch: [
      { at: [16.5, 17.5], radius: 5.4 },
      { at: [24, 7.5], radius: 4 },
    ],
    warning: [
      [24.5, 19],
      [30.5, 29.5],
      [18.5, 29.5],
    ],
    warningBang: {
      line: [
        [24.5, 22.6],
        [24.5, 25.4],
      ],
      dot: [24.5, 27.6],
      lineWidth: 1.7,
      dotRadius: 0.95,
    },
    cross: { centre: [25, 25], half: 3, width: 2 },
    prohibition: { from: [6, 26], to: [26, 6], width: 1.8 },
    check: {
      points: [
        [9.5, 16.5],
        [14, 21],
        [22.5, 11],
      ],
      width: 3,
    },
    gap: 1.5,
  },
}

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
const polygon = (points: readonly Point[], grow: number, color?: Rgb, erase?: boolean): Layer => ({
  shape: { kind: 'polygon', points, grow },
  color,
  erase,
})

/** The shapes of one icon, in paint order. */
function layersFor(
  state: ToolbarIconState,
  theme: ToolbarIconTheme,
  size: ToolbarIconSize,
  beamAngle: number
): Layer[] {
  const palette = TOOLBAR_PALETTES[theme]
  const geometry = GEOMETRY[size]
  const marks = MARKS[size]
  const centre = size / 2
  const outer = geometry.rings[2]
  const glyph = GLYPH[state]
  const rings = (color: Rgb): Layer[] => geometry.rings.map((radius) => ring(radius, geometry.ringWidth, color))
  const cut = (width: number): number => width + marks.gap * 2

  switch (glyph) {
    case 'inactive': {
      const { from, to, width } = marks.prohibition

      return [
        ...rings(palette.muted),
        line([from, to], cut(width), undefined, true),
        line([from, to], width, palette.muted),
      ]
    }
    case 'unsupported': {
      const { centre: at, half, width } = marks.cross
      const strokes = [
        [
          [at[0] - half, at[1] - half],
          [at[0] + half, at[1] + half],
        ],
        [
          [at[0] + half, at[1] - half],
          [at[0] - half, at[1] + half],
        ],
      ] as const

      return [
        ...rings(palette.muted),
        disc(at, half * 1.41 + marks.gap + width / 2, undefined, true),
        ...strokes.map((points) => line(points, width, palette.muted)),
      ]
    }
    case 'paused': {
      const [big, small] = marks.sleep

      return [
        ...rings(palette.muted),
        ...marks.sleepNotch.map(({ at, radius }) => disc(at, radius, undefined, true)),
        line(big, marks.sleepWidth[0], palette.amber),
        line(small, marks.sleepWidth[1], palette.amber),
      ]
    }
    case 'copied':
      return [ring(outer, geometry.ringWidth, palette.ring), line(marks.check.points, marks.check.width, palette.green)]
    case 'expired': {
      const { line: bang, dot, lineWidth, dotRadius } = marks.warningBang

      return [
        ...rings(palette.ring),
        polygon(marks.warning, 0.7 + marks.gap, undefined, true),
        polygon(marks.warning, 0.7, palette.amber),
        line(bang, lineWidth, undefined, true),
        disc(dot, dotRadius, undefined, true),
      ]
    }
    case 'waiting':
    case 'active': {
      const layers: Layer[] = [
        ...rings(palette.ring),
        {
          shape: { kind: 'wedge', from: beamAngle - SECTOR_SPAN_DEG, to: beamAngle, radius: outer },
          color: palette.beam,
          alpha: geometry.sector,
        },
        line(
          [
            [centre, centre],
            [
              centre + outer * Math.cos((beamAngle * Math.PI) / 180),
              centre + outer * Math.sin((beamAngle * Math.PI) / 180),
            ],
          ],
          geometry.beamWidth,
          palette.beam
        ),
      ]

      if (glyph === 'active') {
        geometry.markers.forEach((point, index) => {
          layers.push(disc(point, geometry.markerRadius, palette.markers[index]))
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

function insidePolygon(px: number, py: number, points: readonly Point[]): boolean {
  let inside = false

  for (let index = 0, previous = points.length - 1; index < points.length; previous = index, index += 1) {
    const [xi, yi] = points[index]
    const [xj, yj] = points[previous]

    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }

  return inside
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
    case 'polygon':
      return (
        insidePolygon(px, py, shape.points) ||
        shape.points.some((point, index) => {
          const next = shape.points[(index + 1) % shape.points.length]

          return distanceToSegment(px, py, point, next) <= shape.grow
        })
      )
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
}

/** One toolbar icon of a state, in one icon set and size. Transparent everywhere the drawing does not paint. */
export function drawToolbarIcon(
  state: ToolbarIconState,
  theme: ToolbarIconTheme,
  size: ToolbarIconSize,
  options: ToolbarIconOptions = {}
): ToolbarIconPixels {
  const beamAngle = options.beamAngle ?? restingBeamAngle()

  return { size, data: rasterize(layersFor(state, theme, size, beamAngle), size) }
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
