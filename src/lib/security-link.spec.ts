import { isSecurityHash, SECURITY_HASH } from './security-link'

describe(isSecurityHash, () => {
  it('accepts the security hash and nothing else', () => {
    expect(isSecurityHash(SECURITY_HASH)).toBe(true)
    expect(isSecurityHash('#related=https%3A%2F%2Fa.test%2F*')).toBe(false)
    expect(isSecurityHash('')).toBe(false)
  })
})
