import { TabTokensResponse } from '../lib/messages'
import { EmptyState } from '../ui/empty-state'

/**
 * Same headings, icons and badges as the popup, so the same situation reads the same on both surfaces. The panel has
 * no actions of its own: the descriptions point to the popup instead.
 */
export function PanelEmpty({ data }: { data: TabTokensResponse }) {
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
    />
  )
}
