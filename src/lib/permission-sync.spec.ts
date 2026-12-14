import { diffContentScripts, scriptIdFor } from './permission-sync'

describe('diffContentScripts', () => {
  it('registers every granted origin when nothing is registered', () => {
    expect(diffContentScripts([], ['https://a.test'])).toEqual({ register: ['https://a.test'], unregister: [] })
  })

  it('unregisters origins whose permission was removed', () => {
    const registered = [scriptIdFor('https://a.test'), scriptIdFor('https://b.test')]

    expect(diffContentScripts(registered, ['https://a.test'])).toEqual({
      register: [],
      unregister: ['https://b.test'],
    })
  })

  it('ignores script ids that are not ours', () => {
    expect(diffContentScripts(['other-extension-script'], [])).toEqual({ register: [], unregister: [] })
  })

  it('is a no-op when registrations match permissions', () => {
    const registered = [scriptIdFor('https://a.test')]

    expect(diffContentScripts(registered, ['https://a.test'])).toEqual({ register: [], unregister: [] })
  })
})
