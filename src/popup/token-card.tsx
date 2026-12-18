import { TimedCleanup } from '../lib/clipboard-cleanup'
import { ExpiryChip } from '../ui/chip'
import { CountdownRing } from '../ui/countdown-ring'
import { Icon } from '../ui/icon'
import { RemoveTokenButton } from '../ui/remove-token-button'
import { SourcePill } from '../ui/source-pill'

import { cardLabel, Flash } from './cards'
import { TokenRowModel } from './view'

export interface TokenCardProps {
  row: TokenRowModel
  flash: Flash | undefined
  /** The pending cleanup of this card's token, while its countdown runs. */
  cleanup: TimedCleanup | undefined
  /** The clipboard was really cleared for this token a moment ago. */
  cleared: boolean
  nowMs: number
  totalMs: number
  onCopy: (row: TokenRowModel) => void
  onRemove: (row: TokenRowModel) => void
}

/**
 * One detected token. The source is a soft pill, the short fingerprint is the identifier, and the expiry sits below it
 * in muted type. Copy and Remove are two real buttons of the same size, so the card is never one big button.
 */
export function TokenCard({ row, flash, cleanup, cleared, nowMs, totalMs, onCopy, onRemove }: TokenCardProps) {
  return (
    <div className="token-row" data-fingerprint={row.fingerprint}>
      <div className="token-main">
        <span className="token-sources">
          {row.item.sources.map((source) => (
            <SourcePill key={source} source={source} />
          ))}
        </span>
        <span className="token-id" title={row.title}>
          {row.identifier}
          {row.fingerprintHint !== undefined && <span className="token-id-hint">{row.fingerprintHint}</span>}
        </span>
        <ExpiryChip view={row.expiry} plain />
      </div>
      <TokenActions
        row={row}
        flash={flash}
        cleanup={cleanup}
        cleared={cleared}
        nowMs={nowMs}
        totalMs={totalMs}
        onCopy={onCopy}
        onRemove={onRemove}
      />
    </div>
  )
}

/**
 * The fixed action area of a card. It never changes size: one segmented pill with Copy and Remove. While the clipboard
 * countdown runs, the Copy segment grows over the whole pill and Remove fades out. Nothing around it moves.
 */
function TokenActions({ row, flash, cleanup, cleared, nowMs, totalMs, onCopy, onRemove }: TokenCardProps) {
  const showCleared = cleanup === undefined && cleared
  const expanded = cleanup !== undefined || showCleared
  const label = cardLabel(row.title, flash, cleanup, nowMs)

  return (
    <span className={expanded ? 'token-actions is-expanded' : 'token-actions'}>
      <button
        type="button"
        className="token-copy"
        aria-label={showCleared ? `${row.title}. Clipboard cleared` : label}
        title={expanded ? undefined : 'Copy token'}
        onClick={() => onCopy(row)}
      >
        <span className="token-copy-face token-copy-idle">
          <Icon
            name={flash === 'failed' ? 'alertCircle' : flash === 'copied' ? 'check' : 'copy'}
            className={`copy-icon${flash === 'failed' ? ' status-danger' : flash === 'copied' ? ' status-privacy' : ''}`}
          />
        </span>
        <span className="token-copy-face token-copy-timer">
          {cleanup !== undefined && (
            <>
              <span className="token-copy-caption">Clear in</span>
              <CountdownRing
                remainingMs={cleanup.deadlineMs - nowMs}
                totalMs={totalMs}
                description="Time until the copied token is cleared from the clipboard"
              />
            </>
          )}
          {showCleared && (
            <>
              <Icon name="circleCheck" className="token-cleared-icon" />
              <span className="token-copy-caption token-cleared-caption">Clipboard cleared</span>
            </>
          )}
        </span>
      </button>
      <span className="token-divider" aria-hidden="true" />
      <RemoveTokenButton
        className="token-remove-action"
        label={`Remove detected token ${row.title}`}
        tooltip="Remove detected token"
        inert={expanded}
        onRemove={() => onRemove(row)}
      />
    </span>
  )
}
