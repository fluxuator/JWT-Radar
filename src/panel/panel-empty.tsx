import { TabTokensResponse } from '../lib/messages'
import { ActionButton } from '../ui/buttons'
import { EmptyState } from '../ui/empty-state'
import { Icon } from '../ui/icon'

/**
 * Same headings, icons and badges as the popup, so the same situation reads the same on both surfaces. The only action
 * is the waiting state's Reload page, which reloads the inspected page. The other states point to the popup instead.
 */
export function PanelEmpty({
  data,
  onReload,
  onOpenManual,
}: {
  data: TabTokensResponse
  onReload: () => void
  onOpenManual: () => void
}) {
  if (data.unsupported) {
    return (
      <div className="unsupported-state" data-testid="unsupported-state">
        <span className="unsupported-badge">
          <Icon name="globe" className="unsupported-icon" />
        </span>
        <p className="empty-title">Unsupported page</p>
        <p className="empty-description unsupported-description">
          Automatic JWT detection is only available on supported HTTP and HTTPS websites.
        </p>
        <ActionButton tone="secondary" icon="code" label="Open manual decoder" onClick={onOpenManual} />
      </div>
    )
  }
  if (!data.authorized) {
    return (
      <EmptyState
        icon="shieldPlus"
        tone="attention"
        title="Enable JWT detection"
        description="Allow this website in the JWT Radar popup to detect tokens."
      />
    )
  }
  if (data.paused) {
    return (
      <EmptyState
        icon="pauseCircle"
        tone="paused"
        title="Scanning off"
        description="Resume scanning in the JWT Radar popup. Then JWT Radar detects new tokens on this website."
      />
    )
  }

  if (data.needsReload) {
    return (
      <EmptyState
        icon="refresh"
        tone="attention"
        title="Reload required"
        description="Reload this page. Then JWT Radar can read its requests."
      />
    )
  }

  return (
    <EmptyState
      icon="activity"
      tone="active"
      title="Waiting for JWT tokens"
      description="Tokens appear here when JWT Radar detects them."
      actions={<ActionButton tone="secondary" icon="refresh" label="Reload page" onClick={onReload} />}
      hint="Reload the page, or do an action that sends an authenticated request."
    />
  )
}
