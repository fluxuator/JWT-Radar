import { TokenSource } from '../lib/token-store'
import { sourceLabel } from '../lib/token-view'

import { Icon } from './icon'
import { IconName } from './icons'

const SOURCE_ICON: Record<TokenSource, IconName> = {
  header: 'keyRound',
  'local-storage': 'database',
  'session-storage': 'layers',
  cookie: 'cookie',
}

/**
 * Where a token was found, as a small soft pill with its own icon. The tint comes from the `--source-*` tokens, so the
 * source reads at a glance in both themes. The icon and the words say the source; the colour only reinforces it.
 */
export function SourcePill({ source }: { source: TokenSource }) {
  return (
    <span className={`source-pill source-${source}`}>
      <Icon name={SOURCE_ICON[source]} className="source-pill-icon" />
      <span>{sourceLabel(source)}</span>
    </span>
  )
}
