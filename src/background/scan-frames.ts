import { SCAN_FRAME_COUNT } from '../lib/icon-state'

/**
 * The radar sweep for the toolbar, drawn instead of shipped as 144 image files. One clockwise turn is
 * SCAN_FRAME_COUNT frames, drawn once per service worker and kept. The colours are the icon palette.
 */

type Size = 16 | 24 | 32

const NAVY = '#1C2638'
const RING = '#8495AA'
const CYAN = '#22D3EE'
const PINK = '#F472B6'
const PURPLE = '#A78BFA'
/** The sweep wedge: cyan at about 22% over the navy, as a solid colour. */
const WEDGE = '#1D4C60'
const WEDGE_SPAN_DEG = 45

interface Layout {
  radius: number
  rings: number[]
  ringWidth: number
  sweepWidth: number
  dotRadius: number
  dotRing: number
}

/** Hand-tuned per size so the lines stay on whole or half pixels. Two rings at 16 and 24 px, three at 32 px. */
const LAYOUTS: Record<Size, Layout> = {
  16: { radius: 3.5, rings: [4, 6.5], ringWidth: 1, sweepWidth: 1.6, dotRadius: 1.4, dotRing: 6.5 },
  24: { radius: 5.5, rings: [6, 9.5], ringWidth: 1.3, sweepWidth: 2, dotRadius: 2, dotRing: 9.5 },
  32: { radius: 7, rings: [5.5, 10.5, 15], ringWidth: 1.5, sweepWidth: 2.2, dotRadius: 2.3, dotRing: 10.5 },
}

/** Detection dots sit on one ring at fixed angles, in degrees clockwise from the right. */
const DOTS: readonly { angle: number; color: string }[] = [
  { angle: -135, color: PINK },
  { angle: -50, color: PURPLE },
  { angle: 45, color: CYAN },
]

const radians = (degrees: number): number => (degrees * Math.PI) / 180

/** The sweep line of a frame, in degrees clockwise from the right. Frame 0 points up, the turn ends before it. */
export function sweepAngle(frame: number): number {
  return -90 + (frame * 360) / SCAN_FRAME_COUNT
}

function drawFrame(size: Size, frame: number): ImageData {
  const canvas = new OffscreenCanvas(size, size)
  const context = canvas.getContext('2d')

  if (!context) {
    throw new Error('2d context unavailable')
  }

  const layout = LAYOUTS[size]
  const centre = size / 2
  const outer = layout.rings[layout.rings.length - 1]
  const angle = sweepAngle(frame)
  const at = (distance: number, degrees: number): [number, number] => [
    centre + distance * Math.cos(radians(degrees)),
    centre + distance * Math.sin(radians(degrees)),
  ]

  context.fillStyle = NAVY
  context.beginPath()
  context.roundRect(0, 0, size, size, layout.radius)
  context.fill()

  context.strokeStyle = RING
  context.lineWidth = layout.ringWidth
  for (const ring of layout.rings) {
    context.beginPath()
    context.arc(centre, centre, ring, 0, Math.PI * 2)
    context.stroke()
  }

  context.fillStyle = WEDGE
  context.beginPath()
  context.moveTo(centre, centre)
  context.arc(centre, centre, outer, radians(angle - WEDGE_SPAN_DEG), radians(angle))
  context.closePath()
  context.fill()

  const [x, y] = at(outer, angle)

  context.strokeStyle = CYAN
  context.lineWidth = layout.sweepWidth
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(centre, centre)
  context.lineTo(x, y)
  context.stroke()

  for (const dot of DOTS) {
    const [dotX, dotY] = at(layout.dotRing, dot.angle)

    context.fillStyle = dot.color
    context.beginPath()
    context.arc(dotX, dotY, layout.dotRadius, 0, Math.PI * 2)
    context.fill()
  }

  return context.getImageData(0, 0, size, size)
}

let frames: Record<16 | 24 | 32, ImageData>[] | undefined

/** All sizes of one frame. The first call draws every frame, which takes a few milliseconds. */
export function scanFrameData(frame: number): Record<16 | 24 | 32, ImageData> {
  frames ??= Array.from({ length: SCAN_FRAME_COUNT }, (_, index) => ({
    16: drawFrame(16, index),
    24: drawFrame(24, index),
    32: drawFrame(32, index),
  }))

  return frames[frame]
}
