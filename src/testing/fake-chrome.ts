import { fakeChrome as baseFakeChrome, type FakeChromeInit } from '@fluxuator/plugwright/testing'

import { isWithinPattern } from '../lib/match-pattern'

export type { FakeApi, FakeChrome, FakeChromeInit } from '@fluxuator/plugwright/testing'

/** Product wrapper that supplies the JWT Radar match-pattern containment. */
export function fakeChrome(init: FakeChromeInit = {}) {
  return baseFakeChrome({ ...init, matches: init.matches ?? isWithinPattern })
}
