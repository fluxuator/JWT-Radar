import { Icon, PopupStateAction, syncScrollEdges } from '@fluxuator/plugwright/ui'
import { useLayoutEffect, useRef } from 'preact/hooks'

import { TimedCleanup } from '../lib/clipboard-cleanup'
import { TokenRadar } from '../ui/token-radar'

import { Flash } from './cards'
import { expiredToggleLabel } from './expired'
import { ClipboardFeedback, ClipboardFeedbackLine, DevToolsInfo } from './footnotes'
import { TokenCard } from './token-card'
import { ambiguousFingerprints, radarTokens, TokenRowModel } from './view'

import statesStyles from './states.module.scss'
import styles from './token-list.module.scss'

export interface TokenListProps {
  rows: TokenRowModel[]
  /** The rows the radar draws. Defaults to `rows`. The popup passes every row, so hidden expired tokens stay grey dots. */
  radarRows?: TokenRowModel[]
  flashes: Record<string, Flash>
  pending: TimedCleanup | undefined
  nowMs: number
  clipboardTimeoutMs: number
  /** The last clipboard result, shown at the right end of the heading row for two seconds. */
  feedback: ClipboardFeedback | null
  /** Fingerprint of the token whose copy was just cleared from the clipboard, for the short confirmation. */
  clearedFingerprint?: string
  onCopy: (row: TokenRowModel) => void
  /** Removes the token from JWT Radar's cache only. */
  onRemove: (row: TokenRowModel) => void
  /** Monitoring is paused for this site. The list stays as it is and only the radar and its action change. */
  paused: boolean
  onTogglePause: () => void
  /** The compact layout: no DevTools block and a pill radar, so the list gets the space. */
  compact?: boolean
  /** Shown under the list when expired tokens are hidden or shown. Absent when the preference is off or none expired. */
  expiredToggle?: ExpiredToggle
}

export interface ExpiredToggle {
  count: number
  expanded: boolean
  onToggle: () => void
}

export function TokenList({
  rows,
  radarRows,
  flashes,
  pending,
  nowMs,
  clipboardTimeoutMs,
  feedback,
  clearedFingerprint,
  onCopy,
  onRemove,
  paused,
  onTogglePause,
  compact = false,
  expiredToggle,
}: TokenListProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const ambiguous = ambiguousFingerprints(rows)

  // Fade state follows the content, so it is re-read after every render that can change the list height.
  useLayoutEffect(() => {
    if (listRef.current) {
      syncScrollEdges(listRef.current)
    }
  })

  return (
    <div className={`stack${compact ? ' is-compact' : ''}`}>
      <div className={styles['section-row']}>
        <h2 className={`section-title ${styles['section-title']}`}>
          <span>Detected tokens</span>
          <span className="count" aria-label={`${rows.length} tokens`}>
            {rows.length}
          </span>
        </h2>
        <ClipboardFeedbackLine feedback={feedback} />
      </div>
      <div className={`${styles['token-list-frame']} scroll-frame`}>
        <div
          ref={listRef}
          className={`${styles['token-list']} scroll-list`}
          onScroll={() => {
            if (listRef.current) {
              syncScrollEdges(listRef.current)
            }
          }}
        >
          {rows.map((row) => {
            const cleanupHere = pending?.fingerprint === row.fingerprint ? pending : undefined

            return (
              <TokenCard
                key={row.fingerprint}
                row={row}
                ambiguous={ambiguous.has(row.fingerprint)}
                flash={flashes[row.fingerprint]}
                cleanup={cleanupHere}
                cleared={clearedFingerprint === row.fingerprint}
                nowMs={nowMs}
                totalMs={clipboardTimeoutMs}
                onCopy={onCopy}
                onRemove={onRemove}
              />
            )
          })}
          {rows.length === 0 && (
            <div className={styles['no-active-tokens']}>
              <p className={statesStyles['hint-title']}>No active tokens</p>
              <p className="muted">All detected tokens have expired.</p>
            </div>
          )}
        </div>
      </div>
      {expiredToggle && (
        <button
          type="button"
          className={`link secondary ${statesStyles['link-with-icon']} ${styles['expired-toggle']}`}
          aria-expanded={expiredToggle.expanded}
          onClick={expiredToggle.onToggle}
        >
          <Icon name={expiredToggle.expanded ? 'chevronDown' : 'chevronRight'} className={statesStyles['link-icon']} />
          {expiredToggleLabel(expiredToggle.count, expiredToggle.expanded)}
        </button>
      )}
      <DevToolsInfo collapsed={compact} />
      <div className={`popup-state-stack ${styles['popup-state-stack-tokens']}`}>
        <PopupStateAction
          visual={<TokenRadar tokens={radarTokens(radarRows ?? rows, nowMs)} animated={!paused} />}
          label={paused ? 'Resume scanning' : 'Pause scanning'}
          overlay={paused ? 'play' : 'pause'}
          adaptive
          reserveLabel={paused ? 'Pause scanning' : 'Resume scanning'}
          compact={compact}
          onClick={onTogglePause}
        />
      </div>
    </div>
  )
}
