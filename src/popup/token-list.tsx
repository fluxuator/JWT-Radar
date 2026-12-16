import { useLayoutEffect, useRef } from 'react'

import { TimedCleanup } from '../lib/clipboard-cleanup'
import { PopupStateAction } from '../ui/buttons'
import { ExpiryChip } from '../ui/chip'
import { CountdownRing } from '../ui/countdown-ring'
import { Icon } from '../ui/icon'
import { RemoveTokenButton } from '../ui/remove-token-button'
import { syncScrollEdges } from '../ui/scroll-edges'
import { TokenRadar } from '../ui/token-radar'

import { cardLabel, Flash } from './cards'
import { expiredToggleLabel } from './expired'
import { CopyNotice, CopyStatus, InspectHint } from './footnotes'
import { radarTokens, TokenRowModel } from './view'

export interface TokenListProps {
  rows: TokenRowModel[]
  flashes: Record<string, Flash>
  pending: TimedCleanup | undefined
  nowMs: number
  clipboardTimeoutMs: number
  notice: CopyNotice | null
  onCopy: (row: TokenRowModel) => void
  onRemove: (row: TokenRowModel) => void
  onPause: () => void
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
  flashes,
  pending,
  nowMs,
  clipboardTimeoutMs,
  notice,
  onCopy,
  onRemove,
  onPause,
  expiredToggle,
}: TokenListProps) {
  const listRef = useRef<HTMLDivElement>(null)

  // Fade state follows the content, so it is re-read after every render that can change the list height.
  useLayoutEffect(() => {
    if (listRef.current) {
      syncScrollEdges(listRef.current)
    }
  })

  return (
    <div className="stack">
      <h2 className="section-title">
        <span>Detected tokens</span>
        <span className="count" aria-label={`${rows.length} tokens`}>
          {rows.length}
        </span>
      </h2>
      <div className="token-list-frame scroll-frame">
        <div
          ref={listRef}
          className="token-list scroll-list"
          onScroll={() => {
            if (listRef.current) {
              syncScrollEdges(listRef.current)
            }
          }}
        >
          {rows.map((row) => {
            const cleanupHere = pending?.fingerprint === row.fingerprint ? pending : undefined

            return (
              <div key={row.fingerprint} className="token-item">
                <TokenCard
                  row={row}
                  flash={flashes[row.fingerprint]}
                  cleanup={cleanupHere}
                  nowMs={nowMs}
                  totalMs={clipboardTimeoutMs}
                  onCopy={onCopy}
                />
                <RemoveTokenButton onRemove={() => onRemove(row)} />
              </div>
            )
          })}
          {rows.length === 0 && (
            <div className="no-active-tokens">
              <p className="hint-title">No active tokens</p>
              <p className="muted">All detected tokens have expired.</p>
            </div>
          )}
          {expiredToggle && (
            <button
              type="button"
              className="link secondary link-with-icon expired-toggle"
              aria-expanded={expiredToggle.expanded}
              onClick={expiredToggle.onToggle}
            >
              <Icon name={expiredToggle.expanded ? 'chevronDown' : 'chevronRight'} className="link-icon" />
              {expiredToggleLabel(expiredToggle.count, expiredToggle.expanded)}
            </button>
          )}
        </div>
      </div>
      {/* The copy result takes the reserved 16px band between the list and this hint, so it never moves anything. */}
      <div className="list-footnote">
        <CopyStatus notice={notice} />
        <InspectHint />
      </div>
      <div className="row center">
        {/* The compact radar is the monitoring control: it shows the visible tokens and pauses on click. */}
        <PopupStateAction
          size="compact"
          visual={<TokenRadar tokens={radarTokens(rows)} animated />}
          label="Pause monitoring"
          overlay="pause"
          onClick={onPause}
        />
      </div>
    </div>
  )
}

interface TokenCardProps {
  row: TokenRowModel
  flash: Flash | undefined
  cleanup: TimedCleanup | undefined
  nowMs: number
  totalMs: number
  onCopy: (row: TokenRowModel) => void
}

/** The card is the only control: one tab stop, Enter or Space copies. The copy icon is decorative. */
function TokenCard({ row, flash, cleanup, nowMs, totalMs, onCopy }: TokenCardProps) {
  const label = cardLabel(row.title, flash, cleanup, nowMs)

  return (
    <div
      className="token-row"
      role="button"
      tabIndex={0}
      data-fingerprint={row.fingerprint}
      aria-label={label}
      title={label}
      // A mouse click copies without leaving the keyboard focus ring behind. Keyboard users keep their focus.
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        event.currentTarget.blur()
        onCopy(row)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onCopy(row)
        }
      }}
    >
      <div className="token-main">
        <span className="token-name" title={row.title}>
          {row.title}
        </span>
        <span className="muted token-meta">{row.secondary}</span>
        <ExpiryChip view={row.expiry} plain />
      </div>
      {/* One fixed action area for every copy state, so the button and the ring sit in the same place. */}
      <span className="copy-action">
        <CopySlot flash={flash} cleanup={cleanup} nowMs={nowMs} totalMs={totalMs} />
      </span>
    </div>
  )
}

/** The copy state on a card: a flash, a countdown, or the copy icon. Decorative; the card carries the name. */
function CopySlot({
  flash,
  cleanup,
  nowMs,
  totalMs,
}: {
  flash: Flash | undefined
  cleanup: TimedCleanup | undefined
  nowMs: number
  totalMs: number
}) {
  if (flash === 'failed') {
    return (
      <span className="copy-slot">
        <Icon name="alertCircle" className="copy-icon status-danger" />
      </span>
    )
  }
  if (flash === 'copied') {
    return (
      <span className="copy-slot">
        <Icon name="check" className="copy-icon status-privacy" />
      </span>
    )
  }
  if (cleanup) {
    return (
      <CountdownRing
        remainingMs={cleanup.deadlineMs - nowMs}
        totalMs={totalMs}
        caption={{ icon: 'clipboard', text: 'Auto-clear' }}
        description="Time until the copied token is cleared from the clipboard"
      />
    )
  }

  return (
    <span className="copy-slot">
      <Icon name="copy" className="copy-icon" />
    </span>
  )
}
