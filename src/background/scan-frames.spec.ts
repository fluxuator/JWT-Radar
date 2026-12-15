import { SCAN_FRAME_COUNT } from '../lib/icon-state'

import { sweepAngle } from './scan-frames'

describe('sweepAngle', () => {
  it('starts pointing up and turns clockwise once over all frames', () => {
    expect(sweepAngle(0)).toBe(-90)
    expect(sweepAngle(SCAN_FRAME_COUNT / 4)).toBe(0)
    expect(sweepAngle(SCAN_FRAME_COUNT)).toBe(270)
  })
})

class FakeContext {
  calls: string[] = []
  fillStyle = ''
  strokeStyle = ''
  lineWidth = 0
  lineCap = ''

  constructor(readonly size: number) {}

  beginPath = () => this.calls.push('beginPath')
  roundRect = () => this.calls.push('roundRect')
  fill = () => this.calls.push(`fill ${this.fillStyle}`)
  arc = () => this.calls.push('arc')
  stroke = () => this.calls.push(`stroke ${this.strokeStyle}`)
  moveTo = () => this.calls.push('moveTo')
  lineTo = () => this.calls.push('lineTo')
  closePath = () => this.calls.push('closePath')
  getImageData = () => ({ width: this.size }) as ImageData
}

function stubCanvas(withContext = true): FakeContext[] {
  const contexts: FakeContext[] = []

  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      constructor(readonly width: number) {}

      getContext() {
        if (!withContext) {
          return null
        }

        const context = new FakeContext(this.width)

        contexts.push(context)

        return context
      }
    }
  )

  return contexts
}

describe('scanFrameData', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('draws every frame in all three toolbar sizes on the first call', async () => {
    const contexts = stubCanvas()
    const { scanFrameData } = await import('./scan-frames')

    const frame = scanFrameData(1)

    expect([frame[16].width, frame[24].width, frame[32].width]).toEqual([16, 24, 32])
    expect(contexts).toHaveLength(SCAN_FRAME_COUNT * 3)
  })

  it('keeps the drawn frames, so later calls draw nothing', async () => {
    const contexts = stubCanvas()
    const { scanFrameData } = await import('./scan-frames')

    scanFrameData(0)
    scanFrameData(2)

    expect(contexts).toHaveLength(SCAN_FRAME_COUNT * 3)
  })

  it('draws the navy tile, the rings, the cyan sweep and three detection dots', async () => {
    const contexts = stubCanvas()
    const { scanFrameData } = await import('./scan-frames')

    scanFrameData(0)

    const large = contexts.find((context) => context.size === 32) as FakeContext

    expect(large.calls[2]).toBe('fill #1C2638')
    expect(large.calls.filter((call) => call === 'stroke #8495AA')).toHaveLength(3)
    expect(large.calls).toContain('stroke #22D3EE')
    expect(large.calls.filter((call) => /^fill #(F472B6|A78BFA|22D3EE)$/.test(call))).toHaveLength(3)
  })

  it('throws when the canvas has no 2d context, so the caller can stop the sweep', async () => {
    stubCanvas(false)

    const { scanFrameData } = await import('./scan-frames')

    expect(() => scanFrameData(0)).toThrow('2d context unavailable')
  })
})
