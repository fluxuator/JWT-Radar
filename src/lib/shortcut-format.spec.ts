import { formatShortcut } from './shortcut-format'

describe(formatShortcut, () => {
  it('uses macOS symbols for modifiers and spoken words for screen readers', () => {
    const keys = formatShortcut('Alt+Shift+J', 'mac')

    expect(keys?.map((key) => key.label)).toEqual(['⌥', '⇧', 'J'])
    expect(keys?.map((key) => key.spoken)).toEqual(['Option', 'Shift', 'J'])
  })

  it('uses plain words on Windows and Linux', () => {
    expect(formatShortcut('Alt+Shift+J', 'other')?.map((key) => key.label)).toEqual(['Alt', 'Shift', 'J'])
  })

  it('maps Mac-only Chrome modifier names', () => {
    expect(formatShortcut('MacCtrl+Shift+K', 'mac')?.map((key) => key.label)).toEqual(['⌃', '⇧', 'K'])
    expect(formatShortcut('MacCtrl+Shift+K', 'other')?.map((key) => key.label)).toEqual(['Ctrl', 'Shift', 'K'])
  })

  it('reads the symbol form Chrome reports on macOS', () => {
    expect(formatShortcut('⌥⇧J', 'mac')?.map((key) => key.spoken)).toEqual(['Option', 'Shift', 'J'])
    expect(formatShortcut('⌥⇧J', 'other')?.map((key) => key.label)).toEqual(['Alt', 'Shift', 'J'])
  })

  it('returns null when nothing is assigned', () => {
    expect(formatShortcut('', 'mac')).toBeNull()
    expect(formatShortcut('   ', 'other')).toBeNull()
  })
})
