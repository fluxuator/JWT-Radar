import { CountdownRing, FieldError, Icon, JsonLeafValue, JsonTree } from '@fluxuator/plugwright/ui'
import { ComponentChildren, Fragment, TargetedKeyboardEvent } from 'preact'
import { useId, useMemo, useRef, useState } from 'preact/hooks'
import { Temporal } from 'temporal-polyfill'

import { ClaimChange, diffClaims } from '../lib/claims-diff'
import { claimTimes, JsonObject, ParsedJwt, parseJwt } from '../lib/jwt'
import { TokenListItem } from '../lib/messages'
import { formatAbsolute, formatRelative } from '../lib/time'
import { TokenPresentation } from '../lib/token-presentation'
import { describeExpiry, sourceLabel } from '../lib/token-view'
import { ExpiryChip, InfoChip } from '../ui/chip'

import { describeClaim, STANDARD_CLAIMS } from './claims'
import { CopyButton } from './copy-button'
import { ClipboardFeedback, useClipboardFeedback } from './use-clipboard-feedback'

const SEGMENT_CLASSES = ['raw-part-header', 'raw-part-payload', 'raw-part-signature'] as const
const TIME_CLAIMS = ['iat', 'nbf', 'exp'] as const
const TIME_LABELS = {
  iat: 'Issued at',
  nbf: 'Not before',
  exp: 'Expires at',
} as const

export const nowMs = (): number => Temporal.Now.instant().epochMilliseconds

type Tab = 'decoded' | 'claims'

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'decoded', label: 'Decoded' },
  { id: 'claims', label: 'Claims' },
]

const has = (payload: JsonObject, name: string): boolean => Object.prototype.hasOwnProperty.call(payload, name)

const BASE64URL = /^[A-Za-z0-9_-]+$/

/**
 * True when the text has the shape of a JWT: three dot-separated base64url segments, with a header and a payload.
 * Only then is it coloured. Anything else is shown in the neutral text colour, so arbitrary text never looks like a token.
 * This checks the shape only: it does not decode, verify or repair the token.
 */
export function hasJwtShape(text: string): boolean {
  const parts = text.trim().split('.')

  return (
    parts.length === 3 &&
    parts.every((part, index) => (index === 2 ? part === '' || BASE64URL.test(part) : BASE64URL.test(part)))
  )
}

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
  title: 'Manual decoder',
  secondary: 'Paste a JWT to decode and inspect its contents.',
  sources: 'Manual decoder',
}

/**
 * One inspector for both modes. Detected tokens come from the tab; manual tokens come from the decoder. Sections that
 * only make sense for a detected token (History, Token comparison) are rendered only in detected mode.
 */
export function TokenInspector(props: InspectorProps) {
  const [tab, setTab] = useState<Tab>('decoded')
  const token = props.mode === 'detected' ? props.item.token : (props.manual.decoded ?? '')
  const { countdown, cleared } = useClipboardFeedback(
    token,
    props.mode === 'detected' ? { mode: 'detected' } : { mode: 'manual', copyId: props.manual.copyId }
  )
  const parsed = token === '' ? null : parseJwt(token)
  const presentation = props.mode === 'detected' ? props.presentation : MANUAL_PRESENTATION
  const zone = Temporal.Now.timeZoneId()

  if (props.mode === 'detected' && parsed === null) {
    return null
  }

  // Claims needs a decoded token. Manual mode keeps it disabled until one decodes, and falls back to Decoded.
  const claimsEnabled = parsed !== null
  const activeTab: Tab = claimsEnabled ? tab : 'decoded'
  const alg = parsed ? String(parsed.header.alg) : ''
  const expiry = parsed ? describeExpiry(token, nowMs()) : undefined

  const raw = <RawSource props={props} token={token} parsed={parsed} countdown={countdown} cleared={cleared} />

  // The heading, its status badges and the tabs never scroll: the body below them is the only part that does.
  return (
    <>
      <div className="inspector-top">
        <InspectorHeader mode={props.mode} presentation={presentation} alg={alg} expiry={expiry} />
        <TabStrip activeTab={activeTab} claimsEnabled={claimsEnabled} onSelect={setTab} />
      </div>
      <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`} className="inspector-body">
        {activeTab === 'decoded' && (
          <DecodedView parsed={parsed} zone={zone} raw={raw} detected={props.mode === 'detected' ? props : null} />
        )}
        {activeTab === 'claims' && parsed && <ClaimsTable payload={parsed.payload} zone={zone} />}
      </div>
    </>
  )
}

function InspectorHeader({
  mode,
  presentation,
  alg,
  expiry,
}: {
  mode: InspectorProps['mode']
  presentation: TokenPresentation
  alg: string
  expiry: ReturnType<typeof describeExpiry> | undefined
}) {
  return (
    <header className="inspector-header">
      <div className="inspector-heading">
        <h2 className="inspector-title" title={presentation.title}>
          {presentation.title}
        </h2>
        <p className="inspector-meta">
          {mode === 'detected' ? `${presentation.secondary} · ${alg}` : presentation.secondary}
        </p>
      </div>
      {/* Status badges sit on the right. They wrap below the title when the panel is narrow. Nothing is reserved
        when there is no status, so the header stays one row. */}
      {expiry && (
        <div className="inspector-badges">
          <ExpiryChip view={expiry} />
          <InfoChip text="Decoded successfully" tone="success" />
          <InfoChip text="Signature not verified" tone="warning" />
        </div>
      )}
    </header>
  )
}

function TabStrip({
  activeTab,
  claimsEnabled,
  onSelect,
}: {
  activeTab: Tab
  claimsEnabled: boolean
  onSelect: (tab: Tab) => void
}) {
  const tabRef = useRef<Record<Tab, HTMLButtonElement | null>>({ decoded: null, claims: null })

  // Arrow keys move between tabs and select them (WAI-ARIA tabs pattern). Tab leaves the tablist as usual.
  const onTabKeyDown = (event: TargetedKeyboardEvent<HTMLButtonElement>): void => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0

    if (step === 0) {
      return
    }
    event.preventDefault()

    const at = TABS.findIndex((candidate) => candidate.id === activeTab)
    const next = TABS[(at + step + TABS.length) % TABS.length].id

    if (next === 'claims' && !claimsEnabled) {
      return
    }
    onSelect(next)
    tabRef.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label="Token views" className="inspector-tabs">
      {TABS.map((candidate) => {
        const disabled = candidate.id === 'claims' && !claimsEnabled

        return (
          <button
            key={candidate.id}
            ref={(element) => {
              tabRef.current[candidate.id] = element
            }}
            type="button"
            role="tab"
            id={`tab-${candidate.id}`}
            aria-selected={activeTab === candidate.id}
            aria-controls={`panel-${candidate.id}`}
            aria-disabled={disabled || undefined}
            disabled={disabled}
            tabIndex={activeTab === candidate.id ? 0 : -1}
            className="inspector-tab"
            onClick={() => onSelect(candidate.id)}
            onKeyDown={onTabKeyDown}
          >
            {candidate.label}
          </button>
        )
      })}
    </div>
  )
}

/** The Raw JWT section of either mode, with the clipboard group at its right end. */
function RawSource({
  props,
  token,
  parsed,
  countdown,
  cleared,
}: {
  props: InspectorProps
  token: string
  parsed: ParsedJwt | null
  countdown: ClipboardFeedback['countdown']
  cleared: ClipboardFeedback['cleared']
}) {
  // The countdown of this view's copy, or the cleared confirmation that replaces it, then Copy token. Copy token is the
  // primary action only in detected mode, where Decode is absent.
  const clipboard =
    countdown || cleared || parsed ? (
      <ClipboardGroup props={props} token={token} parsed={parsed} countdown={countdown} cleared={cleared} />
    ) : null

  return props.mode === 'detected' ? (
    <RawJwtSection mode="detected" token={token} trailing={clipboard} />
  ) : (
    <RawJwtSection mode="manual" manual={props.manual} trailing={clipboard} />
  )
}

function ClipboardGroup({
  props,
  token,
  parsed,
  countdown,
  cleared,
}: {
  props: InspectorProps
  token: string
  parsed: ParsedJwt | null
  countdown: ClipboardFeedback['countdown']
  cleared: ClipboardFeedback['cleared']
}) {
  return (
    <div className="raw-group raw-group-clipboard" role="group" aria-label="Clipboard actions">
      {countdown && (
        <>
          <span className="clipboard-caption">
            <Icon name="clipboard" className="clipboard-caption-icon" />
            Auto-clear
          </span>
          <CountdownRing
            remainingMs={countdown.remainingMs}
            totalMs={countdown.totalMs}
            size="compact"
            description="Time left before the copied token is cleared from the clipboard"
          />
        </>
      )}
      {cleared && (
        <span className="clipboard-cleared" role="status">
          <Icon name="circleCheck" className="clipboard-cleared-icon" />
          Clipboard cleared
        </span>
      )}
      {parsed && (
        <CopyButton
          label="Copy token"
          text={token}
          tokenForCleanup={token}
          primary={props.mode === 'detected'}
          origin={props.mode === 'detected' ? 'detected' : 'manual'}
          onCopied={props.mode === 'manual' ? props.manual.onCopied : undefined}
        />
      )}
    </div>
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
  meta?: ComponentChildren
  copy?: ComponentChildren
  defaultOpen?: boolean
  /** Renders the body only while the section is open, so collapsed content is not in the DOM at all. */
  lazy?: boolean
  children: ComponentChildren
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
  parsed: ParsedJwt | null
  zone: string
  raw: ComponentChildren
  detected: DetectedProps | null
}) {
  return (
    <div className="stack-lg">
      {raw}
      {parsed && <DecodedSections parsed={parsed} zone={zone} detected={detected} />}
    </div>
  )
}

function DecodedSections({
  parsed,
  zone,
  detected,
}: {
  parsed: ParsedJwt
  zone: string
  detected: DetectedProps | null
}) {
  const alg = String(parsed.header.alg)

  return (
    <>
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
      {/* Both are short, so they share one row when the panel is wide and stack when it is narrow. */}
      <div className="inspector-pair">
        <InspectorSection title="Timestamps">
          <TimestampTable payload={parsed.payload} zone={zone} />
        </InspectorSection>
        {detected && (
          <InspectorSection title="History" defaultOpen={false}>
            <table className="timestamp-table history-table">
              <tbody>
                <tr>
                  <th scope="row">Source</th>
                  <td className="history-source">{detected.item.sources.map(sourceLabel).join(', ')}</td>
                </tr>
                <tr>
                  <th scope="row">First seen</th>
                  <td>{formatAbsolute(Temporal.Instant.fromEpochMilliseconds(detected.item.firstSeen), zone)}</td>
                </tr>
                <tr>
                  <th scope="row">Last seen</th>
                  <td>{formatAbsolute(Temporal.Instant.fromEpochMilliseconds(detected.item.lastSeen), zone)}</td>
                </tr>
              </tbody>
            </table>
          </InspectorSection>
        )}
      </div>
      {detected && (
        <>
          <TokenComparison
            parsed={parsed}
            current={detected.item}
            tokens={detected.tokens}
            presentations={detected.presentations}
          />
        </>
      )}
    </>
  )
}

/**
 * The Raw JWT section, the same in both modes. A detected token shows a read-only field, collapsed by default and
 * collapsed again for each token. The manual decoder shows an editable field, open, with Clear and Decode in the header.
 */
type RawJwtProps = ({ mode: 'detected'; token: string } | { mode: 'manual'; manual: ManualDecoder }) & {
  trailing: ComponentChildren
}

function RawJwtSection(props: RawJwtProps) {
  const errorId = useId()

  if (props.mode === 'detected') {
    return (
      <InspectorSection
        key={props.token}
        title="Raw JWT"
        defaultOpen={false}
        lazy
        copy={<div className="raw-actions">{props.trailing}</div>}
      >
        <RawTokenField value={props.token} />
      </InspectorSection>
    )
  }

  const { manual } = props

  return (
    <InspectorSection
      title="Raw JWT"
      lazy
      copy={
        <div className="raw-actions">
          <ManualActions manual={manual} />
          {props.trailing}
        </div>
      }
    >
      <RawTokenField
        value={manual.input}
        onChange={manual.onInput}
        invalid={manual.failed}
        errorId={manual.failed ? errorId : undefined}
      />
      {manual.failed && <FieldError id={errorId}>Invalid JWT. Check the token format and try again.</FieldError>}
    </InspectorSection>
  )
}

/** Editing actions of the Manual decoder: Clear (ghost) and Decode (primary). Shared compact size. */
function ManualActions({ manual }: { manual: ManualDecoder }) {
  return (
    <div className="raw-group" role="group" aria-label="Editing actions">
      <button
        type="button"
        className="button compact ghost"
        onClick={manual.onClear}
        disabled={manual.input === '' && manual.decoded === null}
      >
        <Icon name="trash2" className="button-icon" />
        Clear
      </button>
      <button
        type="button"
        className="button compact primary"
        onClick={manual.onDecode}
        disabled={manual.input.trim() === ''}
      >
        Decode
      </button>
    </div>
  )
}

/**
 * The token with its header, payload and signature colours, under a transparent textarea. The text the user edits,
 * the caret, the selection and copying all belong to the textarea, so the colours never change the text.
 */
function RawTokenField({
  value,
  onChange,
  invalid = false,
  errorId,
}: {
  value: string
  onChange?: (value: string) => void
  invalid?: boolean
  errorId?: string
}) {
  const highlightRef = useRef<HTMLPreElement>(null)
  const colored = hasJwtShape(value)

  return (
    <div className={colored ? 'raw-field raw-field-colored' : 'raw-field'}>
      <pre ref={highlightRef} className="raw-field-highlight" aria-hidden="true">
        {colored &&
          value.split('.').map((segment, position) => (
            <Fragment key={segment}>
              {position > 0 && '.'}
              <span className={SEGMENT_CLASSES[position]}>{segment}</span>
            </Fragment>
          ))}
      </pre>
      <textarea
        className="raw-field-input"
        aria-label="Raw JWT"
        aria-invalid={invalid || undefined}
        aria-describedby={errorId}
        placeholder={onChange ? 'Paste a JWT' : undefined}
        spellcheck={false} // Lowercase on purpose: Preact ignores `spellCheck`, and the field would stay spellchecked.
        value={value}
        readOnly={onChange === undefined}
        onInput={(event) => onChange?.(event.currentTarget.value)}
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

/** Each time claim as a date in the panel's zone, its value exactly as the token has it, and a relative time. */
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
        <thead>
          <tr>
            <th scope="col">Claim</th>
            <th scope="col">Date and time</th>
            <th scope="col">Raw value</th>
            <th scope="col">Relative</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((name) => {
            const instant = times[name]

            return (
              <tr key={name}>
                <th scope="row">{TIME_LABELS[name]}</th>
                <td>{instant ? formatAbsolute(instant, zone) : 'Not a valid timestamp'}</td>
                <td className="timestamp-raw">{JSON.stringify(payload[name])}</td>
                <td className="muted">{instant ? formatRelative(instant, current) : ''}</td>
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

const KIND_LABEL: Record<ClaimChange['kind'], string> = {
  changed: 'changed',
  added: 'added',
  removed: 'removed',
}
const KIND_MARK: Record<ClaimChange['kind'], string> = {
  changed: '~',
  added: '+',
  removed: '-',
}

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
