import { IconTheme } from '@fluxuator/plugwright/lib'

import { SCAN_FRAME_COUNT } from '../lib/icon-state'

import { drawToolbarImages, ToolbarImageData } from './toolbar-images'

/**
 * The radar sweep for the toolbar, drawn instead of shipped as image files. One clockwise turn is SCAN_FRAME_COUNT
 * frames. Each icon set draws its frames once per service worker and keeps them. A frame is the radar with token
 * markers and the beam at the frame's angle, on a transparent background.
 */

/** The sweep line of a frame, in degrees clockwise from the right. Frame 0 points up, the turn ends before it. */
export function sweepAngle(frame: number): number {
  return -90 + (frame * 360) / SCAN_FRAME_COUNT
}

const frames = new Map<IconTheme, ToolbarImageData[]>()

/** All sizes of one frame. The first call for an icon set draws every frame, which takes a few milliseconds. */
export function scanFrameData(frame: number, theme: IconTheme): ToolbarImageData {
  let set = frames.get(theme)

  if (!set) {
    set = Array.from({ length: SCAN_FRAME_COUNT }, (_, index) =>
      drawToolbarImages('active', theme, { beamAngle: sweepAngle(index) })
    )
    frames.set(theme, set)
  }

  return set[frame]
}
