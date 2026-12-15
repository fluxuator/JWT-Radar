import { ActionButton, ManageWebsitesLink } from '../ui/buttons'
import { EmptyState } from '../ui/empty-state'
import { HelpPopover } from '../ui/help-popover'
import { Icon } from '../ui/icon'

/**
 * The popup states that have no token list. Each one is built from EmptyState and the shared buttons, so the spacing
 * and type match between states.
 */

/**
 * Monitoring is on but no token has been read yet, so the page needs a reload. Reload is the only action: Pause shows
 * once tokens are listed. The two-step progress shows the site is allowed and the reload is what is left.
 */
export function WaitingView({
  onReload,
  onManageRelatedHosts,
}: {
  onReload: () => void
  onManageRelatedHosts: () => void
}) {
  return (
    <EmptyState
      icon="refresh"
      tone="attention"
      title="Reload required"
      description="Reload this page to start monitoring requests."
      lead={<SetupProgress step="reload" />}
      actions={<ActionButton tone="reload" icon="refresh" label="Reload page" onClick={onReload} />}
      hint={
        <>
          <p className="hint-title">Still no tokens?</p>
          <p>Your application may send authenticated requests to another domain.</p>
          <div className="empty-links">
            <HelpPopover
              id="related-hosts-help"
              dialogLabel="How to find related hosts"
              triggerClassName="link secondary link-with-icon"
              triggerContent={
                <>
                  <Icon name="external" className="link-icon" />
                  How to find related hosts
                </>
              }
              above
            >
              <RelatedHostsSteps />
            </HelpPopover>
            <span className="link-dot" aria-hidden="true" />
            <button type="button" className="link secondary link-with-icon" onClick={onManageRelatedHosts}>
              <Icon name="gear" className="link-icon" />
              Manage related hosts
            </button>
          </div>
        </>
      }
    />
  )
}

/** How to find the destination of an authenticated request in Chrome DevTools. Plain steps, no screens. */
function RelatedHostsSteps() {
  return (
    <>
      <ol className="help-steps">
        <li>Open Chrome DevTools and select the Network tab.</li>
        <li>Reload the page or perform an action that sends an authenticated request.</li>
        <li>Select a request and open Headers.</li>
        <li>Under Request Headers, look for Authorization: Bearer.</li>
        <li>Find the destination hostname in General → Request URL.</li>
        <li>Add that hostname as a related host in JWT Radar Settings, reload the page, and repeat the action.</li>
      </ol>
      <p>The Fetch/XHR filter in the Network tab shows only API requests, which narrows the list.</p>
      <p>
        Chrome&apos;s host permission restrictions prevent JWT Radar from discovering some request destinations on its
        own, so this check is manual.
      </p>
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

export function PausedView({ onResume }: { onResume: () => void }) {
  return (
    <EmptyState
      icon="pauseCircle"
      tone="paused"
      title="Monitoring paused"
      description="Resume monitoring to detect new tokens on this website."
      actions={<ActionButton tone="resume" icon="play" label="Resume monitoring" onClick={onResume} />}
    />
  )
}

/** Shown when the site has no permission yet. Enabling asks Chrome for it, so it must stay a direct user click. */
export function DisabledView({ onEnable }: { onEnable: () => void }) {
  return (
    <EmptyState
      icon="shieldPlus"
      tone="attention"
      title="Enable JWT detection"
      description="Allow JWT Radar to detect tokens on this website. All processing stays in your browser."
      lead={<SetupProgress step="allow" />}
      actions={
        <>
          <ActionButton tone="enable" icon="shieldPlus" label="Enable for this site" onClick={onEnable} />
          <ManageWebsitesLink onManage={() => void chrome.runtime.openOptionsPage()} />
        </>
      }
    />
  )
}

/** Information, not an error: the tab is not a page JWT Radar can read (for example chrome:// or the new tab page). */
export function UnsupportedView() {
  return (
    <EmptyState
      icon="globe"
      title="No supported website"
      description="Open an HTTP or HTTPS website to use JWT Radar."
    />
  )
}
