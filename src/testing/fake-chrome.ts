import { isWithinPattern } from '@fluxuator/plugwright/lib'
import { fakeChrome as baseFakeChrome, FakeChromeInit } from '@fluxuator/plugwright/testing'

export type { FakeApi, FakeChrome, FakeChromeInit } from '@fluxuator/plugwright/testing'

/** Product wrapper that supplies the JWT Radar match-pattern containment. */
export function fakeChrome(init: FakeChromeInit = {}) {
  return baseFakeChrome({ ...init, matches: init.matches ?? isWithinPattern })
}
