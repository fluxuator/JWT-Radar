import { TokenPresentation } from '../lib/token-presentation'
import { describeExpiry } from '../lib/token-view'
import { ExpiryChip, InfoChip } from '../ui/chip'

import { InspectorProps } from './inspector-types'

import styles from './inspector-header.module.scss'

interface InspectorHeaderProps {
  mode: InspectorProps['mode']
  presentation: TokenPresentation
  alg: string
  expiry: ReturnType<typeof describeExpiry> | undefined
}

export function InspectorHeader({ mode, presentation, alg, expiry }: InspectorHeaderProps) {
  return (
    <header className={styles['inspector-header']}>
      <div className={styles['inspector-heading']}>
        <h2 className={styles['inspector-title']} title={presentation.title}>
          {presentation.title}
        </h2>
        <p className={styles['inspector-meta']}>
          {mode === 'detected' ? `${presentation.secondary} · ${alg}` : presentation.secondary}
        </p>
      </div>
      {/* Status badges sit on the right. They wrap below the title when the panel is narrow. Nothing is reserved
        when there is no status, so the header stays one row. */}
      {expiry && (
        <div className={styles['inspector-badges']}>
          <ExpiryChip view={expiry} />
          <InfoChip text="Decoded successfully" tone="success" />
          <InfoChip text="Signature not verified" tone="warning" />
        </div>
      )}
    </header>
  )
}
