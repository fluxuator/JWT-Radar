import { isWithinPattern } from '@fluxuator/plugwright/lib'
import { fakeChrome as baseFakeChrome, FakeChromeInit } from '@fluxuator/plugwright/testing'

export type { FakeApi, FakeChrome, FakeChromeInit } from '@fluxuator/plugwright/testing'

const HAS_PORT = /^[^/]*\/\/[^/]*:\d+(\/|$)/

/** As Chrome answers `permissions.contains`: a grant for one port never contains a pattern without a port. */
const contains = (sub: string, grant: string): boolean =>
  isWithinPattern(sub, grant) && (HAS_PORT.test(sub) || !HAS_PORT.test(grant))

/** Product wrapper that supplies the JWT Radar match-pattern containment. */
export function fakeChrome(init: FakeChromeInit = {}) {
  return baseFakeChrome({ ...init, matches: init.matches ?? contains })
}
