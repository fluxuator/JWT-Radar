import { TokenListItem } from '../lib/messages'
import { TokenPresentation } from '../lib/token-presentation'

/** The manual decoder's state. The panel keeps it in memory only: it survives switching views and is gone on close. */
export interface ManualDecoder {
  input: string
  /** The decoded token, or null until the current input has been decoded successfully. */
  decoded: string | null
  /** True after a failed Decode of the current input. */
  failed: boolean
  /** Identity of this workflow's Copy token, or null. Only that copy's countdown and confirmation are shown. */
  copyId: string | null
  /** Called with the identity of a successful Copy token made here. */
  onCopied: (copyId: string) => void
  onInput: (value: string) => void
  onDecode: () => void
  onClear: () => void
}

export type DetectedProps = {
  mode: 'detected'
  item: TokenListItem
  presentation: TokenPresentation
  tokens: TokenListItem[]
  /** Names and fingerprints of the tab's tokens, for the comparison picker. */
  presentations?: Map<string, TokenPresentation>
}

export type InspectorProps =
  | DetectedProps
  | {
      mode: 'manual'
      manual: ManualDecoder
    }
