import { SCAN_FRAME_COUNT } from '../lib/icon-state'

import { scanFrameData, sweepAngle } from './scan-frames'

vi.mock('./toolbar-images', () => ({
  drawToolbarImages: vi.fn((state: string, theme: string, options: { beamAngle: number }) => ({
    state,
    theme,
    beamAngle: options.beamAngle,
  })),
}))

describe('sweepAngle', () => {
  it('starts pointing up and turns clockwise once over all frames', () => {
    expect(sweepAngle(0)).toBe(-90)
    expect(sweepAngle(SCAN_FRAME_COUNT / 4)).toBe(0)
    expect(sweepAngle(SCAN_FRAME_COUNT)).toBe(270)
  })
})

describe('scanFrameData', () => {
  it('draws the active radar with the beam at the angle of the frame', () => {
    expect(scanFrameData(6, 'dark')).toEqual({
      state: 'active',
      theme: 'dark',
      beamAngle: sweepAngle(6),
    })
  })

  it('keeps one set of frames per icon set and reuses it', () => {
    expect(scanFrameData(0, 'light')).toBe(scanFrameData(0, 'light'))
    expect(scanFrameData(0, 'light')).not.toBe(scanFrameData(0, 'dark'))
  })
})
