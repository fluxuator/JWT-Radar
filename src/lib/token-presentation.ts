import { fingerprintOf } from './clipboard-cleanup'
import { TokenListItem } from './messages'
import { sourceLabel } from './token-view'

/** How a token is named on screen. The popup and the DevTools panel both use it, so a token has one name everywhere. */
export interface TokenPresentation {
  fingerprint: string
  /** The storage key name when there is one, otherwise a short fingerprint. */
  title: string
  /** Fingerprint and sources, or only the sources when the title is a key name. */
  secondary: string
  /** Source labels only, for places that show the fingerprint elsewhere. */
  sources: string
}

/** The naming parts of a token, for a card that lays them out on its own lines. */
export interface TokenIdentity extends TokenPresentation {
  /** The first 8 characters of the fingerprint: the short identifier shown on a card. */
  short: string
  /** The trimmed storage key or cookie name, when the token has one. */
  keyName: string | undefined
}

/** Pure part of the naming rules, given the token's fingerprint. */
export function presentWithFingerprint(item: TokenListItem, fingerprint: string): TokenIdentity {
  const sources = item.sources.map(sourceLabel).join(', ')
  const short = fingerprint.slice(0, 8)
  // The storage key is the title when there is one. The fingerprint stays visible as the secondary line.
  const keyName = item.names.find((name) => name.trim() !== '')?.trim()

  return {
    fingerprint,
    title: keyName ?? `Token ${short}`,
    secondary: keyName === undefined ? sources : `${short} · ${sources}`,
    sources,
    short,
    keyName,
  }
}

export async function presentToken(item: TokenListItem): Promise<TokenIdentity> {
  return presentWithFingerprint(item, await fingerprintOf(item.token))
}
