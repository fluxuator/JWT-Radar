import { Temporal } from 'temporal-polyfill'

import { formatAbsolute, formatCompactSpan, formatExact, formatRelative } from './time'

const now = Temporal.Instant.from('2026-12-13T12:00:00Z')

describe('formatRelative', () => {
  it('describes a future instant in minutes', () => {
    expect(formatRelative(now.add({ minutes: 42 }), now)).toBe('in 42 min')
  })

  it('describes a past instant with ago', () => {
    expect(formatRelative(now.subtract({ minutes: 3 }), now)).toBe('3 min ago')
  })

  it('switches to hours after two hours', () => {
    expect(formatRelative(now.add({ hours: 5 }), now)).toBe('in 5 h')
  })

  it('uses seconds below one minute', () => {
    expect(formatRelative(now.add({ seconds: 30 }), now)).toBe('in 30 s')
  })

  it('adds minutes to hours', () => {
    expect(formatRelative(now.add({ hours: 2, minutes: 30 }), now)).toBe('in 2 h 30 min')
  })

  it('uses days, months and years instead of hours', () => {
    expect(formatRelative(now.add({ hours: 5 * 24 }), now)).toBe('in 5 days')
    expect(formatRelative(now.add({ hours: 90 * 24 }), now)).toBe('in 3 months')
    expect(formatRelative(now.add({ hours: 26681 * 24 }), now)).toBe('in 73 years')
  })

  it('reads singular units correctly', () => {
    expect(formatRelative(now.add({ hours: 24 }), now)).toBe('in 1 day')
  })

  it('describes the past with ago in the same units', () => {
    expect(formatRelative(now.subtract({ minutes: 15 }), now)).toBe('15 min ago')
  })
})

describe('formatAbsolute', () => {
  it('formats in the given time zone', () => {
    expect(formatAbsolute(now, 'Europe/Berlin')).toBe('2026-12-13 13:00')
    expect(formatAbsolute(now, 'UTC')).toBe('2026-12-13 12:00')
  })
})

describe('formatCompactSpan', () => {
  const minute = 60_000

  it('uses one unit for minutes, hours and days', () => {
    expect(formatCompactSpan(5 * minute)).toBe('5 min')
    expect(formatCompactSpan(2 * 60 * minute)).toBe('2 h')
    expect(formatCompactSpan(4 * 24 * 60 * minute)).toBe('4 days')
  })

  it('drops the minutes after the hours, which the longer wording keeps', () => {
    expect(formatCompactSpan(150 * minute)).toBe('2 h')
  })

  it('reads one day as singular and seconds as seconds', () => {
    expect(formatCompactSpan(24 * 60 * minute)).toBe('1 day')
    expect(formatCompactSpan(42_000)).toBe('42 s')
  })
})

describe(formatExact, () => {
  it('gives the date, the time with seconds, the time zone and its offset', () => {
    expect(formatExact(now, 'Europe/Berlin')).toBe('2026-12-13 13:00:00 (Europe/Berlin, UTC+01:00)')
  })

  it('follows the zone, also across a date change', () => {
    expect(formatExact(now.add({ hours: 12 }), 'Asia/Tokyo')).toBe('2026-12-14 09:00:00 (Asia/Tokyo, UTC+09:00)')
  })
})
