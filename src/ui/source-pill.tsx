import { Icon, IconName } from '@fluxuator/plugwright/ui'

import { TokenSource } from '../lib/token-store'
import { sourceLabel } from '../lib/token-view'

import styles from './source-pill.module.scss'

const SOURCE_ICON: Record<TokenSource, IconName> = {
  header: 'keyRound',
  'local-storage': 'database',
  'session-storage': 'layers',
  cookie: 'cookie',
}

interface SourcePillProps {
  source: TokenSource
}

/**
 * Where a token was found, as an icon and a label with no background. Only the icon takes its colour from the `--source-*-fg` tokens. The
 * words say the source; the colour only reinforces it.
 */
export function SourcePill({ source }: SourcePillProps) {
  return (
    <span className={`${styles['source-pill']} ${styles[`source-${source}`]}`}>
      <Icon name={SOURCE_ICON[source]} className={styles['source-pill-icon']} />
      <span>{sourceLabel(source)}</span>
    </span>
  )
}
