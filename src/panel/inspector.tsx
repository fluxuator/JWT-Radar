import { useState } from 'preact/hooks'
import { Temporal } from 'temporal-polyfill'

import { parseJwt } from '../lib/jwt'
import { TokenPresentation } from '../lib/token-presentation'
import { describeExpiry } from '../lib/token-view'

import { ClaimsTable } from './claims-table'
import { DecodedView } from './decoded-view'
import { InspectorHeader } from './inspector-header'
import { Tab, TabStrip } from './inspector-tabs'
import { InspectorProps } from './inspector-types'
import { DetectedRawJwt, ManualRawJwt } from './raw-jwt'
import { useClipboardFeedback } from './use-clipboard-feedback'

import styles from './inspector.module.scss'

export const nowMs = (): number => Temporal.Now.instant().epochMilliseconds

const MANUAL_PRESENTATION: TokenPresentation = {
  fingerprint: '',
  title: 'Manual decoder',
  secondary: 'Paste a JWT to decode and inspect its contents.',
  sources: 'Manual decoder',
}

/** The token in view (the tab's detected one, or the decoded manual one) and the clipboard state of its copy. */
function useInspectedToken(props: InspectorProps) {
  const detected = props.mode === 'detected'
  const token = detected ? props.item.token : (props.manual.decoded ?? '')
  const feedback = useClipboardFeedback(
    token,
    detected ? { mode: 'detected' } : { mode: 'manual', copyId: props.manual.copyId }
  )

  return { token, ...feedback }
}

/**
 * One inspector for both modes. Detected tokens come from the tab; manual tokens come from the decoder. Sections that
 * only make sense for a detected token (History, Token comparison) are rendered only in detected mode.
 */
export function TokenInspector(props: InspectorProps) {
  const [tab, setTab] = useState<Tab>('decoded')
  const { token, countdown, cleared } = useInspectedToken(props)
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

  const source = {
    token,
    canCopy: parsed !== null,
    countdown,
    cleared,
  }
  const raw =
    props.mode === 'detected' ? <DetectedRawJwt {...source} /> : <ManualRawJwt manual={props.manual} {...source} />

  // The heading, its status badges and the tabs never scroll: the body below them is the only part that does.
  return (
    <>
      <div className={styles['inspector-top']}>
        <InspectorHeader mode={props.mode} presentation={presentation} alg={alg} expiry={expiry} />
        <TabStrip activeTab={activeTab} claimsEnabled={claimsEnabled} onSelect={setTab} />
      </div>
      <div
        role="tabpanel"
        id={`panel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        className={styles['inspector-body']}
      >
        {activeTab === 'decoded' && (
          <DecodedView parsed={parsed} zone={zone} raw={raw} detected={props.mode === 'detected' ? props : null} />
        )}
        {activeTab === 'claims' && parsed && <ClaimsTable payload={parsed.payload} zone={zone} />}
      </div>
    </>
  )
}
