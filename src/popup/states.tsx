import { ReactNode } from 'react'

import { CLIPBOARD_HINT_LINK, CLIPBOARD_HINT_TEXT } from '../lib/clipboard-hint'
import { ActionButton, BottomActions, PopupStateAction } from '../ui/buttons'
import { HelpPopover } from '../ui/help-popover'
import { Icon } from '../ui/icon'
import { IconName } from '../ui/icons'
import { RadarToken, TokenRadar } from '../ui/token-radar'

/**
 * The popup states that have no token list. Each one is built from EmptyState and the shared buttons, so the spacing
 * and type match between states.
 */

/**
 * Both onboarding steps share one layout: the two-step progress, a passive state circle with its title and one
 * explanation, then optional help. The website row and the bottom action area follow, directly above the footer.
 */
function OnboardingStep({
  step,
  icon,
  label,
  description,
  actions,
  hint,
  siteBar,
}: {
  step: 'allow' | 'reload'
  icon: IconName
  label: string
  description: string
  actions: ReactNode
  hint?: ReactNode
  siteBar?: ReactNode
}) {
  return (
    <>
      <div className="empty-state" data-testid="empty-state">
        <SetupProgress step={step} />
        <div className="popup-state-stack">
          <PopupStateAction
            passive
            visual={<Icon name={icon} className="popup-state-icon" />}
            label={label}
            description={description}
          />
        </div>
        {hint !== undefined && <div className="empty-hint">{hint}</div>}
      </div>
      {siteBar}
      <BottomActions>{actions}</BottomActions>
    </>
  )
}

/**
 * Monitoring is on but no token has been read yet, so the page needs a reload. The next step is one primary button in
 * the bottom action area. Closing the popup is the way to postpone it, so there is no "later" button.
 */
export function WaitingView({
  onReload,
  onManageRelatedHosts,
  siteBar,
}: {
  onReload: () => void
  onManageRelatedHosts: () => void
  siteBar?: ReactNode
}) {
  return (
    <OnboardingStep
      step="reload"
      icon="refresh"
      label="Almost ready"
      description="Reload the page to start detecting tokens."
      actions={<ActionButton tone="reload" icon="refresh" label="Reload page" onClick={onReload} />}
      hint={<RelatedHostsHint title="No tokens after reloading?" onManage={onManageRelatedHosts} />}
      siteBar={siteBar}
    />
  )
}

/** The related hosts hint shared by the states that wait for a first token: a short reason, help and Settings. */
function RelatedHostsHint({ title, onManage }: { title: string; onManage: () => void }) {
  return (
    <>
      <p className="hint-title">{title}</p>
      <p>Your application may send authenticated requests to another domain.</p>
      <div className="empty-links">
        <HelpPopover
          id="related-hosts-help"
          dialogLabel="How to find related hosts"
          heading="How to find related hosts"
          triggerClassName="link secondary link-with-icon"
          triggerContent={
            <>
              <Icon name="help" className="link-icon" />
              How to find related hosts
            </>
          }
          sheet
        >
          <RelatedHostsSteps onManage={onManage} />
        </HelpPopover>
        <button type="button" className="link secondary link-with-icon" onClick={onManage}>
          <Icon name="gear" className="link-icon" />
          Manage related hosts
        </button>
      </div>
    </>
  )
}

/**
 * The page is already read (it loaded after the site was allowed) and no token has appeared yet. Nothing to reload. The
 * radar is the action: it sweeps while monitoring runs, and clicking it pauses monitoring.
 */
export function IdleView({
  cleared = false,
  onPause,
  onManageRelatedHosts,
}: {
  cleared?: boolean
  onPause: () => void
  onManageRelatedHosts: () => void
}) {
  return (
    <div className="empty-state" data-testid="empty-state">
      <div className="popup-state-stack">
        <PopupStateAction
          visual={<TokenRadar tokens={[]} animated />}
          label="Waiting for JWT tokens"
          actionLabel="Pause monitoring"
          overlay="pause"
          swapLabel
          onClick={onPause}
        />
        <p className="empty-description">
          {cleared
            ? 'Tokens were cleared. If the site sends them only when it loads, reload the page.'
            : 'Tokens will appear here as soon as they are detected.'}
        </p>
      </div>
      <div className="empty-hint">
        <RelatedHostsHint title="Missing tokens?" onManage={onManageRelatedHosts} />
      </div>
    </div>
  )
}

/** Four DevTools steps to find where an authenticated request goes. DevTools labels are set in medium weight. */
function RelatedHostsSteps({ onManage }: { onManage: () => void }) {
  return (
    <>
      <ol className="help-steps">
        <li>
          Open Chrome DevTools and select the <b className="help-label">Network</b> tab.
        </li>
        <li>
          Reload the page or repeat the action. The <b className="help-label">Fetch/XHR</b> filter narrows the list.
        </li>
        <li>
          Select a request. Under <b className="help-label">Headers</b>, <b className="help-label">Request Headers</b>,
          look for <b className="help-label">Authorization: Bearer</b>.
        </li>
        <li>
          Copy the host from <b className="help-label">General</b>, <b className="help-label">Request URL</b>. Add it as
          a related host, then reload.
        </li>
      </ol>
      <p className="help-note">
        Fetch/XHR does not cover every authenticated request. JWT Radar cannot see requests to hosts you have not
        allowed, so this check is manual.
      </p>
      <button type="button" className="button help-action" onClick={onManage}>
        <Icon name="gear" className="link-icon" />
        Manage related hosts
      </button>
    </>
  )
}

/**
 * Two steps of the initial website setup. "allow": step 1 is current (amber) and step 2 waits (grey). "reload": step 1
 * is done (green check) and step 2 is current. It describes the setup, not whether a token will be found.
 */
function SetupProgress({ step }: { step: 'allow' | 'reload' }) {
  const allowing = step === 'allow'

  return (
    <ol className="setup-progress" aria-label="Setup progress">
      <li className={`setup-step ${allowing ? 'setup-step-current' : 'setup-step-done'}`}>
        <span className="setup-dot">{allowing ? '1' : <Icon name="check" className="setup-dot-icon" />}</span>
        <span>{allowing ? 'Allow website' : 'Website allowed'}</span>
      </li>
      <li className="setup-line" aria-hidden="true" />
      <li className={`setup-step ${allowing ? 'setup-step-pending' : 'setup-step-current'}`}>
        <span className="setup-dot">2</span>
        <span>Reload page</span>
      </li>
    </ol>
  )
}

/**
 * Monitoring is paused. The radar stands still and keeps the markers of the tokens already detected. Clicking it resumes.
 */
export function PausedView({ tokens, onResume }: { tokens: RadarToken[]; onResume: () => void }) {
  return (
    <div className="empty-state" data-testid="empty-state">
      <div className="popup-state-stack">
        <PopupStateAction
          visual={<TokenRadar tokens={tokens} animated={false} />}
          label="Monitoring paused"
          actionLabel="Resume monitoring"
          overlay="play"
          swapLabel
          onClick={onResume}
        />
        <p className="empty-description">Resume monitoring to detect new tokens on this website.</p>
      </div>
    </div>
  )
}

/** Shown when the site has no permission yet. Enabling asks Chrome for it, so it must stay a direct user click. */
export function DisabledView({
  onEnable,
  onManageWebsites,
  siteBar,
}: {
  onEnable: () => void
  onManageWebsites: () => void
  siteBar?: ReactNode
}) {
  return (
    <OnboardingStep
      step="allow"
      icon="shieldPlus"
      label="Website not allowed"
      description="JWT Radar reads tokens only on websites you allow. All processing stays in your browser."
      actions={
        <>
          <ActionButton tone="enable" icon="shieldPlus" label="Enable for this site" onClick={onEnable} />
          <ActionButton tone="secondary" icon="gear" label="Manage allowed websites" onClick={onManageWebsites} />
        </>
      }
      siteBar={siteBar}
    />
  )
}

/** Information, not an error: the tab is not a page JWT Radar can read (for example chrome:// or the new tab page). */
export function UnsupportedView() {
  return (
    <div className="empty-state" data-testid="empty-state">
      <div className="popup-state-stack">
        <PopupStateAction
          visual={<Icon name="globe" className="popup-state-icon" />}
          label="Unsupported page"
          description="Open an HTTP or HTTPS website to use JWT Radar."
          passive
        />
      </div>
    </div>
  )
}

/**
 * One-time tip under the monitoring action, after the first copy while auto-clear is off. A divider, a neutral
 * lightbulb on the first line, one sentence and one link to the Auto-clear switch in Settings. No card, no button.
 */
export function ClipboardTip({ onOpenSecurity }: { onOpenSecurity: () => void }) {
  return (
    <div className="clipboard-tip" role="status">
      <Icon name="lightbulb" className="clipboard-tip-icon" />
      <div className="clipboard-tip-text">
        <p>{CLIPBOARD_HINT_TEXT}</p>
        <button type="button" className="link" onClick={onOpenSecurity}>
          {CLIPBOARD_HINT_LINK}
        </button>
      </div>
    </div>
  )
}
