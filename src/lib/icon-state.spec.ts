import { badgeFor, badgeTextFor, deriveIconState, quickCopyAction, TabIconInput, tooltipFor } from './icon-state'

const base: TabIconInput = {
  authorized: true,
  tokens: [],
  copiedActive: false,
}
const fresh = { expired: false }
const old = { expired: true }

describe('deriveIconState', () => {
  it.each<[string, TabIconInput, string]>([
    [
      'an unsupported page beats every other state',
      {
        ...base,
        unsupported: true,
        authorized: false,
        tokens: [fresh],
      },
      'unsupported',
    ],
    [
      'not authorized is inactive even with tokens',
      {
        ...base,
        authorized: false,
        tokens: [fresh],
      },
      'inactive',
    ],
    ['authorized without tokens is waiting', base, 'waiting'],
    ['a page read from the start without tokens is idle', { ...base, needsReload: false }, 'idle'],
    [
      'a token beats idle',
      {
        ...base,
        needsReload: false,
        tokens: [fresh],
      },
      'active',
    ],
    [
      'a paused site is paused, even with tokens',
      {
        ...base,
        paused: true,
        tokens: [fresh],
      },
      'paused',
    ],
    [
      'no access beats paused',
      {
        ...base,
        authorized: false,
        paused: true,
      },
      'inactive',
    ],
    ['a fresh token is active', { ...base, tokens: [fresh] }, 'active'],
    ['all tokens expired is expired', { ...base, tokens: [old, old] }, 'expired'],
    ['one fresh among expired stays active', { ...base, tokens: [old, fresh] }, 'active'],
    [
      'copy feedback beats active',
      {
        ...base,
        tokens: [fresh],
        copiedActive: true,
      },
      'copied',
    ],
    [
      'copy feedback beats expired',
      {
        ...base,
        tokens: [old],
        copiedActive: true,
      },
      'copied',
    ],
  ])('%s', (_name, input, expected) => {
    expect(deriveIconState(input)).toBe(expected)
  })
})

describe('tooltipFor and badgeFor', () => {
  it('uses the spec wording for each state', () => {
    expect(tooltipFor('inactive', 0)).toBe('JWT Radar - Website not allowed')
    expect(tooltipFor('unsupported', 0)).toBe('JWT Radar - Unsupported page')
    expect(tooltipFor('idle', 0)).toBe('JWT Radar - Scanning on, waiting for JWT tokens')
    expect(tooltipFor('paused', 2)).toBe('JWT Radar - Scanning off')
    expect(tooltipFor('waiting', 0)).toBe('JWT Radar - Reload the page to find tokens')
    expect(tooltipFor('active', 1)).toBe('JWT Radar - Click to copy token')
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

type BadgeInput = Parameters<typeof badgeTextFor>[0]

describe('badgeTextFor', () => {
  const input: BadgeInput = {
    state: 'active',
    count: 2,
    showCount: true,
    failed: false,
  }

  it.each<[string, BadgeInput, string]>([
    ['shows the count', input, '2'],
    ['hides the count when the preference is off', { ...input, showCount: false }, ''],
    [
      'shows the reload hint while waiting',
      {
        ...input,
        state: 'waiting',
        count: 0,
      },
      '\u21bb',
    ],
    [
      'shows the reload hint while waiting, even with the count preference off',
      {
        ...input,
        state: 'waiting',
        count: 0,
        showCount: false,
      },
      '\u21bb',
    ],
    [
      'shows nothing on a site that is not allowed',
      {
        ...input,
        state: 'inactive',
        count: 0,
      },
      '',
    ],
    [
      'shows nothing on a paused site',
      {
        ...input,
        state: 'paused',
        count: 0,
      },
      '',
    ],
    [
      'lets the failure mark win over the reload hint',
      {
        ...input,
        state: 'waiting',
        count: 0,
        failed: true,
      },
      '!',
    ],
  ])('%s', (_name, given, expected) => {
    expect(badgeTextFor(given)).toBe(expected)
  })
})
