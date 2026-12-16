import { Fragment, KeyboardEvent, ReactNode, useId, useMemo, useRef, useState } from 'react'
import { Temporal } from 'temporal-polyfill'

import { ClaimChange, diffClaims } from '../lib/claims-diff'
import { claimTimes, JsonObject, ParsedJwt, parseJwt } from '../lib/jwt'
import { TokenListItem } from '../lib/messages'
import { formatAbsolute, formatRelative } from '../lib/time'
import { TokenPresentation } from '../lib/token-presentation'
import { describeExpiry, sourceLabel } from '../lib/token-view'
import { ExpiryChip, InfoChip } from '../ui/chip'
import { CountdownRing } from '../ui/countdown-ring'
import { Icon } from '../ui/icon'
import { JsonLeafValue, JsonTree } from '../ui/json-tree'

import { describeClaim, STANDARD_CLAIMS } from './claims'
import { CopyButton } from './copy-button'
import { useCleanupCountdown } from './use-cleanup-countdown'

const SEGMENT_CLASSES = ['raw-part-header', 'raw-part-payload', 'raw-part-signature'] as const
const TIME_CLAIMS = ['iat', 'nbf', 'exp'] as const
const TIME_LABELS = { iat: 'Issued at', nbf: 'Not before', exp: 'Expires at' } as const

export const nowMs = (): number => Temporal.Now.instant().epochMilliseconds

type Tab = 'decoded' | 'claims'

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'decoded', label: 'Decoded' },
  { id: 'claims', label: 'Claims' },
]

const has = (payload: JsonObject, name: string): boolean => Object.prototype.hasOwnProperty.call(payload, name)

/** The manual decoder's state. The panel keeps it in memory only: it survives switching views and is gone on close. */
export interface ManualDecoder {
  input: string
  /** The decoded token, or null until the current input has been decoded successfully. */
  decoded: string | null
  /** True after a failed Decode of the current input. */
  failed: boolean
  onInput: (value: string) => void
  onDecode: () => void
  onClear: () => void
}

type DetectedProps = {
  mode: 'detected'
  item: TokenListItem
  presentation: TokenPresentation
  tokens: TokenListItem[]
  /** Names and fingerprints of the tab's tokens, for the comparison picker. */
  presentations?: Map<string, TokenPresentation>
}

export type InspectorProps = DetectedProps | { mode: 'manual'; manual: ManualDecoder }

const MANUAL_PRESENTATION: TokenPresentation = {
  fingerprint: '',
  title: 'Manual token',
  secondary: 'Pasted',
  sources: 'Manual decoder',
}

/**
 * One inspector for both modes. Detected tokens come from the tab; manual tokens come from the decoder. Sections that
 * only make sense for a detected token (History, Token comparison) are rendered only in detected mode.
 */
export function TokenInspector(props: InspectorProps) {
  const [tab, setTab] = useState<Tab>('decoded')
  const tabRef = useRef<Record<Tab, HTMLButtonElement | null>>({ decoded: null, claims: null })
  const token = props.mode === 'detected' ? props.item.token : (props.manual.decoded ?? '')
  const countdown = useCleanupCountdown(token)
  const parsed = token === '' ? null : parseJwt(token)
  const presentation = props.mode === 'detected' ? props.presentation : MANUAL_PRESENTATION
  const zone = Temporal.Now.timeZoneId()

  if (parsed === null) {
    // Detected mode never gets here without a valid token. Manual mode shows the editor alone until a decode succeeds,
    // so no empty decoded sections are rendered.
    if (props.mode === 'detected') {
      return null
    }

    return (
      <div className="inspector-body">
        <RawJwtSection mode="manual" manual={props.manual} />
      </div>
    )
  }

  const expiry = describeExpiry(token, nowMs())

  // Arrow keys move between tabs and select them (WAI-ARIA tabs pattern). Tab leaves the tablist as usual.
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0

    if (step === 0) {
      return
    }
    event.preventDefault()

    const at = TABS.findIndex((candidate) => candidate.id === tab)
    const next = TABS[(at + step + TABS.length) % TABS.length].id

    setTab(next)
    tabRef.current[next]?.focus()
  }

  const raw =
    props.mode === 'detected' ? (
      <RawJwtSection mode="detected" token={token} />
    ) : (
      <RawJwtSection mode="manual" manual={props.manual} />
    )

  return (
    <>
      <header className="inspector-header">
        <div className="inspector-heading">
          <h2 className="inspector-title" title={presentation.title}>
            {presentation.title}
          </h2>
          <p className="inspector-meta">{`${presentation.secondary} · ${String(parsed.header.alg)}`}</p>
        </div>
        <div className="inspector-actions">
          {countdown && <CountdownRing remainingMs={countdown.remainingMs} totalMs={countdown.totalMs} />}
          <CopyButton label="Copy JWT" text={token} tokenForCleanup={token} primary />
        </div>
      </header>
      <div className="status-row">
        <ExpiryChip view={expiry} />
        <InfoChip text="Decoded successfully" tone="success" />
        <InfoChip text="Signature not verified" tone="warning" />
      </div>
      <div role="tablist" aria-label="Token views" className="inspector-tabs">
        {TABS.map((candidate) => (
          <button
            key={candidate.id}
            ref={(element) => {
              tabRef.current[candidate.id] = element
            }}
            type="button"
            role="tab"
            id={`tab-${candidate.id}`}
            aria-selected={tab === candidate.id}
            aria-controls={`panel-${candidate.id}`}
            tabIndex={tab === candidate.id ? 0 : -1}
            className="inspector-tab"
            onClick={() => setTab(candidate.id)}
            onKeyDown={onTabKeyDown}
          >
            {candidate.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="inspector-body">
        {tab === 'decoded' && (
          <DecodedView parsed={parsed} zone={zone} raw={raw} detected={props.mode === 'detected' ? props : null} />
        )}
        {tab === 'claims' && <ClaimsTable payload={parsed.payload} zone={zone} />}
      </div>
    </>
  )
}

/** A collapsible section. The copy action sits beside the toggle, never inside it, so the two stay separate controls. */
function InspectorSection({
  title,
  part,
  meta,
  copy,
  defaultOpen = true,
  lazy = false,
  children,
}: {
  title: string
  part?: string
  meta?: ReactNode
  copy?: ReactNode
  defaultOpen?: boolean
  /** Renders the body only while the section is open, so collapsed content is not in the DOM at all. */
  lazy?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = useId()

  return (
    <section className={`inspector-section${part ? ` ${part}` : ''}`}>
      <div className="section-head">
        <button
          type="button"
          className="section-toggle"
          aria-expanded={open}
          aria-controls={lazy && !open ? undefined : bodyId}
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? 'chevronDown' : 'chevronRight'} className="section-chevron" />
          <span className="section-title-text">{title}</span>
          {meta !== undefined && <span className="section-meta">{meta}</span>}
        </button>
        {copy}
      </div>
      {(!lazy || open) && (
        <div id={bodyId} className="section-body" hidden={!open}>
          {children}
        </div>
      )}
    </section>
  )
}

function DecodedView({
  parsed,
  zone,
  raw,
  detected,
}: {
  parsed: ParsedJwt
  zone: string
  raw: ReactNode
  detected: DetectedProps | null
}) {
  const alg = String(parsed.header.alg)

  return (
    <div className="stack-lg">
      {raw}
      <InspectorSection
        title="Header"
        part="part-header"
        meta={`${Object.keys(parsed.header).length} properties`}
        copy={<CopyButton iconOnly label="Copy header" text={JSON.stringify(parsed.header)} />}
      >
        <JsonTree value={parsed.header} />
      </InspectorSection>
      <InspectorSection
        title="Payload"
        part="part-payload"
        meta={`${Object.keys(parsed.payload).length} claims`}
        copy={<CopyButton iconOnly label="Copy payload" text={JSON.stringify(parsed.payload)} />}
      >
        <JsonTree value={parsed.payload} />
      </InspectorSection>
      <InspectorSection
        title="Signature"
        part="part-signature"
        meta={`${alg} · Not verified`}
        copy={<CopyButton iconOnly label="Copy signature" text={parsed.signature} />}
        defaultOpen={false}
      >
        <p className="muted">Not verified. Raw base64url below.</p>
        <div className="raw-text">{parsed.signature || '(empty)'}</div>
      </InspectorSection>
      <InspectorSection title="Timestamps">
        <TimestampTable payload={parsed.payload} zone={zone} />
      </InspectorSection>
      {detected && (
        <>
          <InspectorSection title="History" defaultOpen={false}>
            <table className="timestamp-table history-table">
              <thead>
                <tr>
                  <th scope="col">Source</th>
                  <th scope="col">First seen</th>
                  <th scope="col">Last seen</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{detected.item.sources.map(sourceLabel).join(', ')}</td>
                  <td>{formatAbsolute(Temporal.Instant.fromEpochMilliseconds(detected.item.firstSeen), zone)}</td>
                  <td>{formatAbsolute(Temporal.Instant.fromEpochMilliseconds(detected.item.lastSeen), zone)}</td>
                </tr>
              </tbody>
            </table>
          </InspectorSection>
          <TokenComparison
            parsed={parsed}
            current={detected.item}
            tokens={detected.tokens}
            presentations={detected.presentations}
          />
        </>
      )}
    </div>
  )
}

/**
 * The Raw JWT section, the same in both modes. A detected token shows a read-only field, collapsed by default and
 * collapsed again for each token. The manual decoder shows an editable field, open, with Clear and Decode in the header.
 */
type RawJwtProps = { mode: 'detected'; token: string } | { mode: 'manual'; manual: ManualDecoder }

function RawJwtSection(props: RawJwtProps) {
  if (props.mode === 'detected') {
    return (
      <InspectorSection key={props.token} title="Raw JWT" defaultOpen={false} lazy>
        <RawTokenField value={props.token} />
      </InspectorSection>
    )
  }

  const { manual } = props

  return (
    <InspectorSection title="Raw JWT" lazy copy={<ManualActions manual={manual} />}>
      <RawTokenField value={manual.input} onChange={manual.onInput} />
      {manual.failed && (
        <div className="stack">
          <div className="status-row">
            <InfoChip text="Decoding failed" tone="error" />
          </div>
          <p className="muted">Not a JWT: expected three base64url segments and a header with alg.</p>
        </div>
      )}
    </InspectorSection>
  )
}

function ManualActions({ manual }: { manual: ManualDecoder }) {
  return (
    <div className="raw-actions">
      <button
        type="button"
        className="button ghost"
        onClick={manual.onClear}
        disabled={manual.input === '' && manual.decoded === null}
      >
        <Icon name="trash2" className="button-icon" />
        Clear
      </button>
      <button type="button" className="button primary" onClick={manual.onDecode} disabled={manual.input.trim() === ''}>
        Decode
      </button>
    </div>
  )
}

/**
 * The token with its header, payload and signature colours, under a transparent textarea. The text the user edits,
 * the caret, the selection and copying all belong to the textarea, so the colours never change the text.
 */
function RawTokenField({ value, onChange }: { value: string; onChange?: (value: string) => void }) {
  const highlightRef = useRef<HTMLPreElement>(null)

  return (
    <div className="raw-field">
      <pre ref={highlightRef} className="raw-field-highlight" aria-hidden="true">
        {value.split('.').map((segment, position) => (
          <Fragment key={segment}>
            {position > 0 && '.'}
            <span className={SEGMENT_CLASSES[position]}>{segment}</span>
          </Fragment>
        ))}
      </pre>
      <textarea
        className="raw-field-input"
        aria-label="Raw JWT"
        placeholder={onChange ? 'Paste a JWT' : undefined}
        spellCheck={false}
        value={value}
        readOnly={onChange === undefined}
        onChange={(event) => onChange?.(event.currentTarget.value)}
        onScroll={(event) => {
          if (highlightRef.current) {
            highlightRef.current.scrollTop = event.currentTarget.scrollTop
            highlightRef.current.scrollLeft = event.currentTarget.scrollLeft
          }
        }}
      />
    </div>
  )
}

/** The readable time under a numeric time claim, or a plain note when the value is not a usable timestamp. The zone is shown once above the table. */
function TimeText({ payload, name, zone }: { payload: JsonObject; name: (typeof TIME_CLAIMS)[number]; zone: string }) {
  const instant = claimTimes(payload)[name]

  if (!instant) {
    return <span className="claim-time claim-time-invalid">Not a valid timestamp</span>
  }

  return <span className="claim-time">{formatAbsolute(instant, zone)}</span>
}

function ClaimValue({ payload, name, zone }: { payload: JsonObject; name: string; zone: string }) {
  const value = payload[name]
  const isTime = (TIME_CLAIMS as readonly string[]).includes(name)

  return (
    <>
      {value !== null && typeof value === 'object' ? <JsonTree value={value} /> : <JsonLeafValue value={value} />}
      {isTime && <TimeText payload={payload} name={name as (typeof TIME_CLAIMS)[number]} zone={zone} />}
    </>
  )
}

/**
 * Claims the token sets, in a compact table. Registered claims that are absent are listed under a control, and a
 * claim that is present with null, false, 0 or an empty string still shows in the table with its value.
 */
export function ClaimsTable({ payload, zone }: { payload: JsonObject; zone: string }) {
  const [showUnset, setShowUnset] = useState(false)
  const unsetId = useId()
  const standard = STANDARD_CLAIMS.filter((name) => has(payload, name))
  const custom = Object.keys(payload).filter((name) => !STANDARD_CLAIMS.includes(name))
  const unset = STANDARD_CLAIMS.filter((name) => !has(payload, name))
  const hasTime = TIME_CLAIMS.some((name) => has(payload, name))

  return (
    <div className="claims">
      {hasTime && <p className="muted">{`Time zone: ${zone}`}</p>}
      <table className="claims-table">
        <thead>
          <tr>
            <th scope="col">Claim</th>
            <th scope="col">Description</th>
            <th scope="col">Value</th>
            <th scope="col">
              <span className="sr-only">Copy</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {[...standard, ...custom].map((name) => {
            const value = payload[name]

            return (
              <tr key={name}>
                <th scope="row" className="claim-name">
                  {name}
                </th>
                <td className="claim-desc">{describeClaim(name) ?? ''}</td>
                <td className="claim-value">
                  <ClaimValue payload={payload} name={name} zone={zone} />
                </td>
                <td className="claim-copy">
                  <CopyButton
                    iconOnly
                    label={`Copy ${name}`}
                    text={typeof value === 'string' ? value : JSON.stringify(value)}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {unset.length > 0 && (
        <>
          <button
            type="button"
            className="unset-toggle"
            aria-expanded={showUnset}
            aria-controls={unsetId}
            onClick={() => setShowUnset(!showUnset)}
          >
            <Icon name={showUnset ? 'chevronDown' : 'chevronRight'} className="section-chevron" />
            {`${showUnset ? 'Hide' : 'Show'} unset claims (${unset.length})`}
          </button>
          <table id={unsetId} className="claims-table claims-unset" hidden={!showUnset}>
            <tbody>
              {unset.map((name) => (
                <tr key={name}>
                  <th scope="row" className="claim-name">
                    {name}
                  </th>
                  <td className="claim-desc">{describeClaim(name) ?? ''}</td>
                  <td className="claim-value muted">not set</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}

/** The numeric value is copied exactly as the token has it. Absolute times name the zone, so they are unambiguous. */
function TimestampTable({ payload, zone }: { payload: JsonObject; zone: string }) {
  const times = claimTimes(payload)
  const current = Temporal.Now.instant()
  const rows = TIME_CLAIMS.filter((name) => has(payload, name))

  if (rows.length === 0) {
    return <p className="muted">No time claims (exp, iat, nbf).</p>
  }

  return (
    <>
      <p className="muted">{`Time zone: ${zone}`}</p>
      <table className="timestamp-table">
        <tbody>
          {rows.map((name) => {
            const instant = times[name]

            return (
              <tr key={name}>
                <th scope="row">{TIME_LABELS[name]}</th>
                <td>{instant ? formatAbsolute(instant, zone) : 'Not a valid timestamp'}</td>
                <td className="muted">{instant ? formatRelative(instant, current) : ''}</td>
                <td className="claim-copy">
                  <CopyButton iconOnly label={`Copy ${name}`} text={JSON.stringify(payload[name])} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

/** Compares the inspected token with another token of the tab. The picker lists the candidates, the result shows the
 * claims that differ. The picker is a list on wide panels and a native select on narrow ones (see panel.css). */
function TokenComparison({
  parsed,
  current,
  tokens,
  presentations,
}: {
  parsed: ParsedJwt
  current: TokenListItem
  tokens: TokenListItem[]
  presentations?: Map<string, TokenPresentation>
}) {
  const [compareWith, setCompareWith] = useState<string | null>(null)
  const candidates = tokens.filter((token) => token.token !== current.token)
  const other = compareWith ? parseJwt(compareWith) : null
  const changes = useMemo(() => (other ? diffClaims(parsed.payload, other.payload) : []), [other, parsed.payload])
  const label = (token: TokenListItem): string =>
    presentations?.get(token.token)?.title ?? `Token ${tokens.indexOf(token) + 1}`

  return (
    <InspectorSection
      title="Token comparison"
      meta={other ? <ChangeCounts changes={changes} /> : undefined}
      defaultOpen={false}
    >
      {candidates.length === 0 ? (
        <p className="muted">No other token to compare with.</p>
      ) : (
        <div className="compare-layout">
          <div className="compare-picker">
            <div className="compare-list" role="group" aria-label="Compare with token">
              {candidates.map((token) => (
                <div key={token.token}>
                  <button
                    type="button"
                    className="panel-token compare-token"
                    aria-current={token.token === compareWith ? 'true' : undefined}
                    onClick={() => setCompareWith(token.token)}
                  >
                    <span className="panel-token-name">{label(token)}</span>
                    <span className="panel-token-source">
                      {presentations?.get(token.token)?.secondary ?? token.sources.map(sourceLabel).join(', ')}
                    </span>
                  </button>
                </div>
              ))}
            </div>
            <div className="compare-field">
              <select
                className="compare-select"
                aria-label="Compare with token"
                value={compareWith ?? ''}
                onChange={(event) => setCompareWith(event.currentTarget.value || null)}
              >
                <option value="">Compare with...</option>
                {candidates.map((token) => (
                  <option key={token.token} value={token.token}>
                    {label(token)}
                  </option>
                ))}
              </select>
              <Icon name="chevronDown" className="compare-chevron" />
            </div>
          </div>
          <div className="compare-result">
            {!other && <p className="muted">Choose a token to see the claims that differ.</p>}
            {other &&
              (changes.length === 0 ? (
                <p className="muted">Same claims.</p>
              ) : (
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th scope="col">Claim</th>
                      <th scope="col">Compared token</th>
                      <th scope="col">Selected token</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changes.map((change) => (
                      <tr key={change.key}>
                        <th scope="row">
                          <span className={`diff-name diff-${change.kind}`}>{change.key}</span>{' '}
                          <DiffMark kind={change.kind} />
                        </th>
                        <td className="claim-value">{change.kind === 'added' ? '' : JSON.stringify(change.before)}</td>
                        <td className="claim-value">{change.kind === 'removed' ? '' : JSON.stringify(change.after)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
          </div>
        </div>
      )}
    </InspectorSection>
  )
}

const KIND_LABEL: Record<ClaimChange['kind'], string> = { changed: 'changed', added: 'added', removed: 'removed' }
const KIND_MARK: Record<ClaimChange['kind'], string> = { changed: '~', added: '+', removed: '-' }

/** A symbol plus its accessible label, so the kind is not carried by colour alone. */
function DiffMark({ kind }: { kind: ClaimChange['kind'] }) {
  return (
    <span className={`diff-mark diff-${kind}`} role="img" aria-label={KIND_LABEL[kind]}>
      {KIND_MARK[kind]}
    </span>
  )
}

function ChangeCounts({ changes }: { changes: ClaimChange[] }) {
  const count = (kind: ClaimChange['kind']): number => changes.filter((change) => change.kind === kind).length

  return (
    <span className="compare-counts">
      <span className="diff-changed">{`${count('changed')} changed`}</span>
      {' · '}
      <span className="diff-added">{`${count('added')} added`}</span>
      {' · '}
      <span className="diff-removed">{`${count('removed')} removed`}</span>
    </span>
  )
}
