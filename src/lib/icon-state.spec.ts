import {
  badgeFor,
  badgeTextFor,
  cleanupIconShare,
  cleanupStepTimes,
  deriveIconState,
  quickCopyAction,
  staticIconPaths,
  TabIconInput,
  tooltipFor,
} from './icon-state'

const base: TabIconInput = { authorized: true, tokens: [], copiedActive: false }
const fresh = { expired: false }
const old = { expired: true }

describe('deriveIconState', () => {
  it.each<[string, TabIconInput, string]>([
    ['not authorized is inactive even with tokens', { ...base, authorized: false, tokens: [fresh] }, 'inactive'],
    ['authorized without tokens is waiting', base, 'waiting'],
    ['a page read from the start without tokens is idle', { ...base, needsReload: false }, 'idle'],
    ['a token beats idle', { ...base, needsReload: false, tokens: [fresh] }, 'active'],
    ['a paused site is paused, even with tokens', { ...base, paused: true, tokens: [fresh] }, 'paused'],
    ['no access beats paused', { ...base, authorized: false, paused: true }, 'inactive'],
    ['a fresh token is active', { ...base, tokens: [fresh] }, 'active'],
    ['all tokens expired is expired', { ...base, tokens: [old, old] }, 'expired'],
    ['one fresh among expired stays active', { ...base, tokens: [old, fresh] }, 'active'],
    ['copy feedback beats active', { ...base, tokens: [fresh], copiedActive: true }, 'copied'],
    ['copy feedback beats expired', { ...base, tokens: [old], copiedActive: true }, 'copied'],
  ])('%s', (_name, input, expected) => {
    expect(deriveIconState(input)).toBe(expected)
  })
})

describe('tooltipFor and badgeFor', () => {
  it('uses the spec wording for each state', () => {
    expect(tooltipFor('inactive', 0)).toBe('JWT Radar - Site access required')
    expect(tooltipFor('idle', 0)).toBe('JWT Radar - Monitoring, no tokens yet')
    expect(tooltipFor('waiting', 0)).toBe('JWT Radar - Reload the page to find tokens')
    expect(tooltipFor('active', 1)).toBe('JWT Radar - Click to copy JWT')
    expect(tooltipFor('active', 3)).toBe('JWT Radar - 3 tokens detected')
    expect(tooltipFor('copied', 1)).toBe('JWT Radar - JWT copied to clipboard')
  })

  it('shows the count from one token up and nothing for none', () => {
    expect(badgeFor(0)).toBe('')
    expect(badgeFor(1)).toBe('1')
    expect(badgeFor(4)).toBe('4')
    expect(badgeFor(120)).toBe('120')
  })
})

describe('quickCopyAction', () => {
  it('copies only when exactly one token is eligible, and never picks among several', () => {
    expect(quickCopyAction({ authorized: false, count: 2 })).toBe('permission')
    expect(quickCopyAction({ authorized: true, count: 0 })).toBe('status')
    expect(quickCopyAction({ authorized: true, count: 1 })).toBe('copy')
    expect(quickCopyAction({ authorized: true, count: 2 })).toBe('select')
  })
})

describe('staticIconPaths', () => {
  it('selects the icon set per theme, for every state', () => {
    expect(staticIconPaths('active', 'dark')[32]).toBe('icons/dark/active-32.png')
    expect(staticIconPaths('expired', 'light')[24]).toBe('icons/light/expired-24.png')
    expect(staticIconPaths('idle', 'dark')[16]).toBe('icons/dark/inactive-16.png')
    expect(staticIconPaths('copied', 'dark')[16]).toBe('icons/dark/copied-16.png')
  })
})

describe('cleanup countdown ring', () => {
  it('shares the remaining delay, and is null once the cleanup is over', () => {
    expect(cleanupIconShare({ deadlineMs: 60_000 }, 60_000, 0)).toBe(1)
    expect(cleanupIconShare({ deadlineMs: 60_000 }, 60_000, 30_000)).toBe(0.5)
    expect(cleanupIconShare({ deadlineMs: 60_000 }, 60_000, 60_000)).toBeNull()
    expect(cleanupIconShare(undefined, 60_000, 0)).toBeNull()
  })

  it('redraws at 75, 50 and 25 percent and at the colour boundaries, only where still ahead', () => {
    expect(cleanupStepTimes(60_000, 60_000, 0)).toEqual([15_000, 30_000, 45_000, 50_000, 55_000])
    expect(cleanupStepTimes(60_000, 60_000, 20_000)).toEqual([30_000, 45_000, 50_000, 55_000])
  })
})

type BadgeInput = Parameters<typeof badgeTextFor>[0]

describe('badgeTextFor', () => {
  const input: BadgeInput = { state: 'active', count: 2, showCount: true, failed: false }

  it.each<[string, BadgeInput, string]>([
    ['shows the count', input, '2'],
    ['hides the count when the preference is off', { ...input, showCount: false }, ''],
    ['shows the reload hint while waiting', { ...input, state: 'waiting', count: 0 }, '\u21bb'],
    [
      'shows the reload hint while waiting, even with the count preference off',
      { ...input, state: 'waiting', count: 0, showCount: false },
      '\u21bb',
    ],
    ['shows nothing on a site that is not allowed', { ...input, state: 'inactive', count: 0 }, ''],
    ['shows nothing on a paused site', { ...input, state: 'paused', count: 0 }, ''],
    ['lets the failure mark win over the reload hint', { ...input, state: 'waiting', count: 0, failed: true }, '!'],
  ])('%s', (_name, given, expected) => {
    expect(badgeTextFor(given)).toBe(expected)
  })
})
