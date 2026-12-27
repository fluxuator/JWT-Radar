import { JsonTree } from '@fluxuator/plugwright/ui'
import { ComponentChildren } from 'preact'
import { Temporal } from 'temporal-polyfill'

import { ParsedJwt } from '../lib/jwt'
import { formatAbsolute } from '../lib/time'
import { sourceLabel } from '../lib/token-view'

import { TimestampTable } from './claims-table'
import { CopyButton } from './copy-button'
import { InspectorSection } from './inspector-section'
import { DetectedProps } from './inspector-types'
import { TokenComparison } from './token-comparison'

import claimsTableStyles from './claims-table.module.scss'
import styles from './decoded-view.module.scss'
import inspectorSectionStyles from './inspector-section.module.scss'

interface DecodedViewProps {
  parsed: ParsedJwt | null
  zone: string
  raw: ComponentChildren
  detected: DetectedProps | null
}

export function DecodedView({ parsed, zone, raw, detected }: DecodedViewProps) {
  return (
    <div className={styles['stack-lg']}>
      {raw}
      {parsed && <DecodedSections parsed={parsed} zone={zone} detected={detected} />}
    </div>
  )
}

interface DecodedSectionsProps {
  parsed: ParsedJwt
  zone: string
  detected: DetectedProps | null
}

function DecodedSections({ parsed, zone, detected }: DecodedSectionsProps) {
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
        <div className={styles['raw-text']}>{parsed.signature || '(empty)'}</div>
      </InspectorSection>
      {/* Both are short, so they share one row when the panel is wide and stack when it is narrow. */}
      <div className={inspectorSectionStyles['inspector-pair']}>
        <InspectorSection title="Timestamps">
          <TimestampTable payload={parsed.payload} zone={zone} />
        </InspectorSection>
        {detected && (
          <InspectorSection title="History" defaultOpen={false}>
            <table className={`${claimsTableStyles['timestamp-table']} ${styles['history-table']}`}>
              <tbody>
                <tr>
                  <th scope="row">Source</th>
                  <td className={styles['history-source']}>{detected.item.sources.map(sourceLabel).join(', ')}</td>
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
