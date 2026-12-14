import { useId, useState } from 'react'

import { buildDiagnostics } from '../lib/diagnostics'
import { contactHref, LINKS } from '../lib/links'
import { announce } from '../ui/announce'
import { copyText } from '../ui/copy-text'
import { Icon } from '../ui/icon'

import { collectDiagnostics } from './collect-diagnostics'

type Outcome = 'idle' | 'copied' | 'failed'

const COPIED = 'Report copied'
const FAILED = 'Could not copy the report. Select the text above and copy it by hand.'

/**
 * Support and diagnostics. The report is built when the user asks, shown in full, and copied only on a second
 * click. Nothing is sent: the email link opens the mail app and attaches nothing. The clipboard auto-clear for
 * tokens does not apply here, because the report holds no token.
 */
export function SupportCard() {
  const [report, setReport] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>('idle')
  const previewId = useId()

  const preview = async (): Promise<void> => {
    setBusy(true)
    setOutcome('idle')
    try {
      setReport(buildDiagnostics(await collectDiagnostics()))
    } finally {
      setBusy(false)
    }
  }

  const copy = async (): Promise<void> => {
    if (report === null) {
      return
    }

    const ok = await copyText(report)

    setOutcome(ok ? 'copied' : 'failed')
    announce(ok ? 'Report copied' : 'Could not copy the report')
  }

  const cancel = (): void => {
    setReport(null)
    setOutcome('idle')
  }

  return (
    <section className="card support-card" aria-labelledby="support-title">
      <div className="card-title">
        <Icon name="help" className="card-icon card-icon-muted" />
        <span id="support-title">Support &amp; diagnostics</span>
      </div>
      <p className="pref-hint">
        Having trouble with JWT Radar? Include a diagnostic report when reporting an issue or contacting support.
      </p>
      <div className="support-actions support-actions-main">
        <button
          type="button"
          className="button"
          onClick={() => void preview()}
          disabled={busy}
          aria-expanded={report !== null}
        >
          <Icon name="clipboard" className="button-icon" />
          Copy diagnostics
        </button>
        <a className="button" href={LINKS.newIssue} target="_blank" rel="noopener noreferrer">
          <Icon name="github" className="button-icon" />
          Report an issue
          <Icon name="external" className="external-mark" />
        </a>
        <a
          className="button"
          href={contactHref()}
          {...(LINKS.supportEmail === null ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          <Icon name="mail" className="button-icon" />
          Contact support
        </a>
      </div>
      {report !== null && (
        <div className="diagnostics-preview-block">
          <p className="pref-hint" id={`${previewId}-label`}>
            This is exactly what will be copied:
          </p>
          <textarea
            className="diagnostics-preview"
            id={previewId}
            readOnly
            rows={12}
            spellCheck={false}
            aria-labelledby={`${previewId}-label`}
            value={report}
          />
          <div className="support-preview-actions">
            {/* Always in the row, so a result appearing never moves the buttons. The check is decorative. */}
            <div className="support-result" role="status" aria-live="polite">
              {outcome === 'copied' && (
                <span className="copy-status-ok">
                  <Icon name="check" className="copy-status-icon" />
                  <span>{COPIED}</span>
                </span>
              )}
              {outcome === 'failed' && <span className="support-result-error">{FAILED}</span>}
            </div>
            <div className="support-buttons">
              <button type="button" className="button support-dismiss" onClick={cancel}>
                {outcome === 'copied' ? 'Close' : 'Cancel'}
              </button>
              <button type="button" className="button primary" onClick={() => void copy()}>
                Copy report
              </button>
            </div>
          </div>
        </div>
      )}
      <p className="support-privacy">
        <Icon name="shieldCheck" className="support-privacy-icon" />
        <span>
          Diagnostics do not include tokens, website URLs, cookies or personal data. Nothing is sent automatically.
        </span>
      </p>
    </section>
  )
}
