import { IconTheme } from '@fluxuator/plugwright/lib'

import { IconState } from '../lib/icon-state'
import { drawToolbarIcons, ToolbarIconOptions, ToolbarIconPixels, ToolbarIconSize } from '../lib/toolbar-icon'

export type ToolbarImageData = Record<ToolbarIconSize, ImageData>

/** Chrome takes ImageData per size. The pixels come from the shared drawing, so no canvas is involved. */
export function toImageData(icons: Record<ToolbarIconSize, ToolbarIconPixels>): ToolbarImageData {
  const image = ({ size, data }: ToolbarIconPixels): ImageData =>
    new ImageData(data as Uint8ClampedArray<ArrayBuffer>, size, size)

  return {
    16: image(icons[16]),
    24: image(icons[24]),
    32: image(icons[32]),
  }
}

export function drawToolbarImages(state: IconState, theme: IconTheme, options?: ToolbarIconOptions): ToolbarImageData {
  return toImageData(drawToolbarIcons(state, theme, options))
}

const drawn = new Map<string, ToolbarImageData>()

/** The static icon of a state in an icon set. Drawn once per service worker and kept. */
export function toolbarImages(state: IconState, theme: IconTheme): ToolbarImageData {
  const key = `${theme}:${state}`
  let images = drawn.get(key)

  if (!images) {
    images = drawToolbarImages(state, theme)
    drawn.set(key, images)
  }

  return images
}
