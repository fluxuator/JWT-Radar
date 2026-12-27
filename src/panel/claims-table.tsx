import { Icon, JsonLeafValue, JsonTree } from '@fluxuator/plugwright/ui'
import { useId, useState } from 'preact/hooks'
import { Temporal } from 'temporal-polyfill'

import { claimTimes, JsonObject } from '../lib/jwt'
import { formatAbsolute, formatRelative } from '../lib/time'

import { describeClaim, STANDARD_CLAIMS } from './claims'
import { CopyButton } from './copy-button'

import styles from './claims-table.module.scss'
import inspectorSectionStyles from './inspector-section.module.scss'

const TIME_CLAIMS = ['iat', 'nbf', 'exp'] as const

const TIME_LABELS = {
  iat: 'Issued at',
  nbf: 'Not before',
  exp: 'Expires at',
} as const

const has = (payload: JsonObject, name: string): boolean => Object.prototype.hasOwnProperty.call(payload, name)

interface TimeTextProps {
  payload: JsonObject
  name: (typeof TIME_CLAIMS)[number]
  zone: string
}

/** The readable time under a numeric time claim, or a plain note when the value is not a usable timestamp. The zone is shown once above the table. */
function TimeText({ payload, name, zone }: TimeTextProps) {
  const instant = claimTimes(payload)[name]

  if (!instant) {
    return <span className={`${styles['claim-time']} ${styles['claim-time-invalid']}`}>Not a valid timestamp</span>
  }

  return <span className={styles['claim-time']}>{formatAbsolute(instant, zone)}</span>
}

interface ClaimValueProps {
  payload: JsonObject
  name: string
  zone: string
}

function ClaimValue({ payload, name, zone }: ClaimValueProps) {
  const value = payload[name]
  const isTime = (TIME_CLAIMS as readonly string[]).includes(name)

  return (
    <>
      {value !== null && typeof value === 'object' ? <JsonTree value={value} /> : <JsonLeafValue value={value} />}
      {isTime && <TimeText payload={payload} name={name as (typeof TIME_CLAIMS)[number]} zone={zone} />}
    </>
  )
}

interface ClaimsTableProps {
  payload: JsonObject
  zone: string
}

/**
 * Claims the token sets, in a compact table. Registered claims that are absent are listed under a control, and a
 * claim that is present with null, false, 0 or an empty string still shows in the table with its value.
 */
export function ClaimsTable({ payload, zone }: ClaimsTableProps) {
  const [showUnset, setShowUnset] = useState(false)
  const unsetId = useId()
  const standard = STANDARD_CLAIMS.filter((name) => has(payload, name))
  const custom = Object.keys(payload).filter((name) => !STANDARD_CLAIMS.includes(name))
  const unset = STANDARD_CLAIMS.filter((name) => !has(payload, name))
  const hasTime = TIME_CLAIMS.some((name) => has(payload, name))

  return (
    <div className={styles['claims']}>
      {hasTime && <p className="muted">{`Time zone: ${zone}`}</p>}
      <table className={styles['claims-table']}>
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
                <th scope="row" className={styles['claim-name']}>
                  {name}
                </th>
                <td className={styles['claim-desc']}>{describeClaim(name) ?? ''}</td>
                <td className={styles['claim-value']}>
                  <ClaimValue payload={payload} name={name} zone={zone} />
                </td>
                <td className={styles['claim-copy']}>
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
            className={styles['unset-toggle']}
            aria-expanded={showUnset}
            aria-controls={unsetId}
            onClick={() => setShowUnset(!showUnset)}
          >
            <Icon
              name={showUnset ? 'chevronDown' : 'chevronRight'}
              className={inspectorSectionStyles['section-chevron']}
            />
            {`${showUnset ? 'Hide' : 'Show'} unset claims (${unset.length})`}
          </button>
          <table id={unsetId} className={`${styles['claims-table']} ${styles['claims-unset']}`} hidden={!showUnset}>
            <tbody>
              {unset.map((name) => (
                <tr key={name}>
                  <th scope="row" className={styles['claim-name']}>
                    {name}
                  </th>
                  <td className={styles['claim-desc']}>{describeClaim(name) ?? ''}</td>
                  <td className={`${styles['claim-value']} muted`}>not set</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}

interface TimestampTableProps {
  payload: JsonObject
  zone: string
}

/** Each time claim as a date in the panel's zone, its value exactly as the token has it, and a relative time. */
export function TimestampTable({ payload, zone }: TimestampTableProps) {
  const times = claimTimes(payload)
  const current = Temporal.Now.instant()
  const rows = TIME_CLAIMS.filter((name) => has(payload, name))

  if (rows.length === 0) {
    return <p className="muted">No time claims (exp, iat, nbf).</p>
  }

  return (
    <>
      <p className="muted">{`Time zone: ${zone}`}</p>
      <table className={styles['timestamp-table']}>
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
                <td className={styles['timestamp-raw']}>{JSON.stringify(payload[name])}</td>
                <td className="muted">{instant ? formatRelative(instant, current) : ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}
