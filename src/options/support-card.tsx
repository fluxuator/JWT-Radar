import { SupportCard as KitSupportCard } from '@fluxuator/plugwright/settings'

import { buildDiagnostics } from '../lib/diagnostics'
import { contactHref, LINKS } from '../lib/links'

import { collectDiagnostics } from './collect-diagnostics'

const PRIVACY_NOTE =
  'Diagnostics contain no tokens, website addresses, cookies or personal data. JWT Radar sends nothing automatically.'

const report = async (): Promise<string> => buildDiagnostics(await collectDiagnostics())

/** The shared support card with this extension's links and diagnostic report. */
export function SupportCard() {
  return (
    <KitSupportCard
      appName="JWT Radar"
      issuesHref={LINKS.newIssue}
      supportHref={contactHref()}
      diagnostics={report}
      diagnosticsNote={PRIVACY_NOTE}
    />
  )
}
