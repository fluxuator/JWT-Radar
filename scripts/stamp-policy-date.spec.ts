import { stampPolicyDate } from './stamp-policy-date'

const POLICY = '# JWT Radar privacy policy\n\nLast updated: 2026-12-14\n\nJWT Radar finds tokens.\n'

describe(stampPolicyDate, () => {
  it('replaces the date and leaves the rest of the text alone', () => {
    expect(stampPolicyDate(POLICY, '2026-12-15')).toBe(
      '# JWT Radar privacy policy\n\nLast updated: 2026-12-15\n\nJWT Radar finds tokens.\n'
    )
  })

  it('adds the line under the first heading when there is none', () => {
    expect(stampPolicyDate('# JWT Radar privacy policy\n\nJWT Radar finds tokens.\n', '2026-12-15')).toBe(
      '# JWT Radar privacy policy\n\nLast updated: 2026-12-15\n\nJWT Radar finds tokens.\n'
    )
  })

  it('gives the same text when it is run twice', () => {
    const once = stampPolicyDate(POLICY, '2026-12-15')

    expect(stampPolicyDate(once, '2026-12-15')).toBe(once)
  })

  it.each(['15.12.2026', '2026-12-15T10:00', '', 'today'])('rejects the date %j', (date) => {
    expect(() => stampPolicyDate(POLICY, date)).toThrow('Expected a date')
  })

  it('refuses a text with no heading and no date line', () => {
    expect(() => stampPolicyDate('Just text.\n', '2026-12-15')).toThrow('no first heading')
  })
})
