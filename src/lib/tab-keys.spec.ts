import { touchesTabState } from './tab-keys'

describe(touchesTabState, () => {
  it('is true for a tab token change and for a reload mark change', () => {
    expect(touchesTabState({ 'tokens:4': {} })).toBe(true)
    expect(touchesTabState({ 'reload:4': {} })).toBe(true)
  })

  it('is false for other keys', () => {
    expect(touchesTabState({ pendingCleanup: {} })).toBe(false)
    expect(touchesTabState({})).toBe(false)
  })
})
