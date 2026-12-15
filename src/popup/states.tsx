import { CLIPBOARD_HINT_TEXT } from '../lib/clipboard-hint'
import { ActionButton, ManageWebsitesLink } from '../ui/buttons'
import { EmptyState } from '../ui/empty-state'

/**
 * The popup states that have no token list. Each one is built from EmptyState and the shared buttons, so the spacing
 * and type match between states.
 */

/** Monitoring is on but no token has been read yet. Reload is the only action: Pause shows once tokens are listed. */
export function WaitingView({ onReload }: { onReload: () => void }) {
  return (
    <EmptyState
      icon="activity"
      tone="active"
      title="Waiting for JWT tokens"
      description="One more step left: reload this page so JWT Radar can read its requests."
      actions={<ActionButton tone="reload" icon="refresh" label="Reload page" onClick={onReload} />}
      hint="Does the token go to another website? Allow that website in Settings, then reload."
    />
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
      icon="shieldOff"
      title="Monitoring disabled"
      description="Allow access to Authorization headers, page storage and cookies to detect JWTs."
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

/** One-time tip under the token list, after the first copy. Text only, so it adds no control to the popup. */
export function ClipboardTip() {
  return (
    <p className="popup-hint" role="status">
      {CLIPBOARD_HINT_TEXT}
    </p>
  )
}
