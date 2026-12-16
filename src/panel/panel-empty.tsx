import { TabTokensResponse } from '../lib/messages'
import { ActionButton } from '../ui/buttons'
import { EmptyState } from '../ui/empty-state'

/**
 * Same headings, icons and badges as the popup, so the same situation reads the same on both surfaces. The only action
 * is the waiting state's Reload page, which reloads the inspected page. The other states point to the popup instead.
 */
export function PanelEmpty({ data, onReload }: { data: TabTokensResponse; onReload: () => void }) {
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
        title="Monitoring paused"
        description="Resume monitoring in the JWT Radar popup to detect new tokens on this website."
      />
    )
  }

  if (data.needsReload) {
    return (
      <EmptyState
        icon="refresh"
        tone="attention"
        title="Reload required"
        description="Reload this page to start monitoring requests."
      />
    )
  }

  return (
    <EmptyState
      icon="activity"
      tone="active"
      title="Waiting for JWT tokens"
      description="Tokens will appear here as soon as they are detected."
      actions={<ActionButton tone="secondary" icon="refresh" label="Reload page" onClick={onReload} />}
      hint="Reload the page or perform an action that sends an authenticated request."
    />
  )
}
