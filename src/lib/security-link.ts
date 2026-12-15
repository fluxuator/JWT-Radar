/**
 * Hash that opens Settings on the Auto-clear clipboard switch. The popup's clipboard tip links here. The Settings page
 * reads it once, scrolls to the switch, focuses it and removes the hash.
 */
export const SECURITY_HASH = '#security'

export function isSecurityHash(hash: string): boolean {
  return hash === SECURITY_HASH
}
