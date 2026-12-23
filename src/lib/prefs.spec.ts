import { DEFAULT_PREFS, withDefaults } from './prefs'

describe('withDefaults', () => {
  it('uses the defaults when nothing is stored', () => {
    expect(withDefaults({})).toEqual(DEFAULT_PREFS)
  })

  it('keeps token count, Quick Copy feedback, the radar animation and hiding expired tokens on by default', () => {
    const prefs = withDefaults({})

    expect(prefs.quickCopyFeedback).toBe(true)
    expect(prefs.showTokenCount).toBe(true)
    expect(prefs.hideExpiredTokens).toBe(true)
    expect(prefs.animateOnDetection).toBe(true)
    expect(prefs.theme).toBe('system')
  })

  it('keeps an animation preference the user saved as off', () => {
    expect(withDefaults({ animateOnDetection: false }).animateOnDetection).toBe(false)
  })

  it('starts with the auto-clear tip not yet shown', () => {
    expect(withDefaults({}).clipboardHintSeen).toBe(false)
    expect(withDefaults({ clipboardHintSeen: true }).clipboardHintSeen).toBe(true)
  })

  it('keeps values saved by an older version (migration from the first release)', () => {
    const prefs = withDefaults({
      animateOnDetection: true,
      relatedOrigins: { 'https://a.test': ['https://api.a.test'] },
    })

    expect(prefs.animateOnDetection).toBe(true)
    expect(prefs.relatedOrigins).toEqual({ 'https://a.test': ['https://api.a.test'] })
  })

  it('replaces malformed values with defaults instead of failing', () => {
    const prefs = withDefaults({
      quickCopyFeedback: 'yes',
      theme: 'neon',
      relatedOrigins: ['not', 'a', 'map'],
      pausedOrigins: 'https://a.test',
    })

    expect(prefs.quickCopyFeedback).toBe(true)
    expect(prefs.theme).toBe('system')
    expect(prefs.relatedOrigins).toEqual({})
    expect(prefs.pausedOrigins).toEqual([])
  })

  it('drops related entries that are not lists of strings, keeps the good ones', () => {
    const prefs = withDefaults({
      relatedOrigins: {
        'https://good.test': ['https://api.good.test'],
        'https://bad.test': 42,
      },
    })

    expect(prefs.relatedOrigins).toEqual({ 'https://good.test': ['https://api.good.test'] })
  })

  it('accepts each theme value', () => {
    expect(withDefaults({ theme: 'light' }).theme).toBe('light')
    expect(withDefaults({ theme: 'dark' }).theme).toBe('dark')
  })

  it('keeps well-formed port ranges and drops malformed ones', () => {
    const prefs = withDefaults({
      relatedRanges: {
        'https://a.test': [
          {
            origin: 'http://localhost',
            start: 8000,
            end: 8005,
          },
          {
            origin: 'http://localhost',
            start: 9000,
            end: 8000,
          },
          {
            origin: 'http://localhost',
            start: 0,
            end: 10,
          },
          'not a range',
        ],
      },
    })

    expect(prefs.relatedRanges).toEqual({
      'https://a.test': [
        {
          origin: 'http://localhost',
          start: 8000,
          end: 8005,
        },
      ],
    })
  })

  it('defaults to no port ranges', () => {
    expect(withDefaults({}).relatedRanges).toEqual({})
  })
})
