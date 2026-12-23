import { diffClaims } from './claims-diff'

describe('diffClaims', () => {
  it('reports added, removed and changed claims, sorted by name', () => {
    const changes = diffClaims(
      {
        sub: '1',
        exp: 10,
        aud: 'x',
      },
      {
        sub: '1',
        exp: 20,
        scope: 'read',
      }
    )

    expect(changes).toEqual([
      {
        key: 'aud',
        kind: 'removed',
        before: 'x',
      },
      {
        key: 'exp',
        kind: 'changed',
        before: 10,
        after: 20,
      },
      {
        key: 'scope',
        kind: 'added',
        after: 'read',
      },
    ])
  })

  it('returns nothing for identical payloads', () => {
    expect(diffClaims({ sub: '1', roles: ['a'] }, { sub: '1', roles: ['a'] })).toEqual([])
  })

  it('treats an explicit null as a value, not as missing', () => {
    expect(diffClaims({ x: null }, {})).toEqual([
      {
        key: 'x',
        kind: 'removed',
        before: null,
      },
    ])
  })
})
