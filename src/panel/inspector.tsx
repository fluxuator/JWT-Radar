import { useState } from 'preact/hooks'
import { Temporal } from 'temporal-polyfill'

import { parseJwt } from '../lib/jwt'
import { TokenPresentation } from '../lib/token-presentation'
import { describeExpiry } from '../lib/token-view'

import { ClaimsTable } from './claims-table'
import { CopyButton } from './copy-button'
import { DecodedView } from './decoded-view'
import { InspectorHeader } from './inspector-header'
import { Tab, TabStrip } from './inspector-tabs'
import { InspectorProps } from './inspector-types'
import { ClipboardGroup, DetectedRawJwt, ManualRawJwt } from './raw-jwt'
import { useClipboardFeedback } from './use-clipboard-feedback'

export const nowMs = (): number => Temporal.Now.instant().epochMilliseconds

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

  // Copy token is the primary action only in detected mode, where Decode is absent.
  const copyToken =
    parsed &&
    (props.mode === 'detected' ? (
      <CopyButton label="Copy token" text={token} tokenForCleanup={token} primary origin="detected" />
    ) : (
      <CopyButton
        label="Copy token"
        text={token}
        tokenForCleanup={token}
        origin="manual"
        onCopied={props.manual.onCopied}
      />
    ))
  const clipboard =
    countdown || cleared || copyToken ? (
      <ClipboardGroup countdown={countdown} cleared={cleared}>
        {copyToken}
      </ClipboardGroup>
    ) : null
  const raw =
    props.mode === 'detected' ? (
      <DetectedRawJwt token={token} actions={clipboard} />
    ) : (
      <ManualRawJwt manual={props.manual} actions={clipboard} />
    )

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
