import { Fragment, KeyboardEvent, ReactNode, useId, useMemo, useRef, useState } from 'react'
import { Temporal } from 'temporal-polyfill'

import { diffClaims } from '../lib/claims-diff'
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

const MASK = '•'.repeat(24)
const SEGMENT_CLASSES = ['raw-part-header', 'raw-part-payload', 'raw-part-signature'] as const
const TIME_CLAIMS = ['iat', 'nbf', 'exp'] as const
const TIME_LABELS = { iat: 'Issued at', nbf: 'Not before', exp: 'Expires at' } as const

export const nowMs = (): number => Temporal.Now.instant().epochMilliseconds

type Tab = 'decoded' | 'raw' | 'claims'

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'decoded', label: 'Decoded' },
  { id: 'raw', label: 'Raw JWT' },
  { id: 'claims', label: 'Claims' },
]

const has = (payload: JsonObject, name: string): boolean => Object.prototype.hasOwnProperty.call(payload, name)

export function TokenInspector({
  item,
  presentation,
  tokens,
}: {
  item: TokenListItem
  presentation: TokenPresentation
  tokens: TokenListItem[]
}) {
  const [tab, setTab] = useState<Tab>('decoded')
  const tabRef = useRef<Record<Tab, HTMLButtonElement | null>>({ decoded: null, raw: null, claims: null })
  const countdown = useCleanupCountdown(item.token)
  const parsed = parseJwt(item.token)

  if (!parsed) {
    return null
  }

  const zone = Temporal.Now.timeZoneId()
  const expiry = describeExpiry(item.token, nowMs())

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
          <CopyButton label="Copy JWT" text={item.token} tokenForCleanup={item.token} primary />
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
        {tab === 'decoded' && <DecodedView parsed={parsed} item={item} zone={zone} tokens={tokens} />}
        {tab === 'raw' && <RawView token={item.token} />}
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
  children,
}: {
  title: string
  part?: string
  meta?: string
  copy?: ReactNode
  defaultOpen?: boolean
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
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? 'chevronDown' : 'chevronRight'} className="section-chevron" />
          <span className="section-title-text">{title}</span>
          {meta !== undefined && <span className="section-meta">{meta}</span>}
        </button>
        {copy}
      </div>
      <div id={bodyId} className="section-body" hidden={!open}>
        {children}
      </div>
    </section>
  )
}

function DecodedView({
  parsed,
  item,
  zone,
  tokens,
}: {
  parsed: ParsedJwt
  item: TokenListItem
  zone: string
  tokens: TokenListItem[]
}) {
  const alg = String(parsed.header.alg)

  return (
    <div className="stack-lg">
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
      <InspectorSection title="History">
        <p className="muted">{`Sources: ${item.sources.map(sourceLabel).join(', ')}`}</p>
        <p className="muted">{`First seen: ${formatAbsolute(Temporal.Instant.fromEpochMilliseconds(item.firstSeen), zone)}`}</p>
        <p className="muted">{`Last seen: ${formatAbsolute(Temporal.Instant.fromEpochMilliseconds(item.lastSeen), zone)}`}</p>
        <CompareView parsed={parsed} current={item} tokens={tokens} />
      </InspectorSection>
    </div>
  )
}

/** The token is hidden until the user reveals it. The segments keep their semantic colours and text is never HTML. */
function RawView({ token }: { token: string }) {
  const [revealed, setRevealed] = useState(false)
  const segments = token.split('.')

  return (
    <div className="stack-lg">
      <div>
        <button type="button" className="button" aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>
          {revealed ? 'Hide token' : 'Reveal token'}
        </button>
      </div>
      <p className="raw-text" aria-label={revealed ? 'Raw token' : 'Raw token hidden'}>
        {revealed
          ? segments.map((segment, position) => (
              <Fragment key={segment}>
                {position > 0 && '.'}
                <span className={SEGMENT_CLASSES[position]}>{segment}</span>
              </Fragment>
            ))
          : MASK}
      </p>
    </div>
  )
}

/** The readable time under a numeric time claim, or a plain note when the value is not a usable timestamp. */
function TimeText({ payload, name, zone }: { payload: JsonObject; name: (typeof TIME_CLAIMS)[number]; zone: string }) {
  const instant = claimTimes(payload)[name]

  if (!instant) {
    return <span className="claim-time claim-time-invalid">Not a valid timestamp</span>
  }

  return <span className="claim-time">{`${formatAbsolute(instant, zone)} ${zone}`}</span>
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

  return (
    <div className="claims">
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

function CompareView({
  parsed,
  current,
  tokens,
}: {
  parsed: ParsedJwt
  current: TokenListItem
  tokens: TokenListItem[]
}) {
  const [compareWith, setCompareWith] = useState<string | null>(null)
  const other = compareWith ? parseJwt(compareWith) : null
  const changes = useMemo(() => (other ? diffClaims(parsed.payload, other.payload) : []), [other, parsed.payload])

  return (
    <div className="compare-layout">
      <div className="compare-field">
        <select
          className="compare-select"
          aria-label="Compare with token"
          value={compareWith ?? ''}
          onChange={(event) => setCompareWith(event.currentTarget.value || null)}
        >
          <option value="">Compare with...</option>
          {tokens
            .filter((token) => token.token !== current.token)
            .map((token) => (
              <option key={token.token} value={token.token}>
                {`Token ${tokens.indexOf(token) + 1}`}
              </option>
            ))}
        </select>
        <Icon name="chevronDown" className="compare-chevron" />
      </div>
      <div className="compare-result">
        {!other && <p className="muted">Choose a token to see the claims that differ.</p>}
        {other &&
          (changes.length === 0 ? (
            <p className="muted">Same claims.</p>
          ) : (
            <table>
              <tbody>
                {changes.map((change) => (
                  <tr key={change.key}>
                    <td>{change.key}</td>
                    <td>{change.kind}</td>
                    <td>{change.kind === 'added' ? '' : JSON.stringify(change.before)}</td>
                    <td>{change.kind === 'removed' ? '' : JSON.stringify(change.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
      </div>
    </div>
  )
}
