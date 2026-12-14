import { SCAN_FRAME_COUNT } from '../lib/icon-state'

import { sweepAngle } from './scan-frames'

describe('sweepAngle', () => {
  it('starts pointing up and turns clockwise once over all frames', () => {
    expect(sweepAngle(0)).toBe(-90)
    expect(sweepAngle(SCAN_FRAME_COUNT / 4)).toBe(0)
    expect(sweepAngle(SCAN_FRAME_COUNT)).toBe(270)
  })
})
