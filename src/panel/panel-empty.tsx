import { ActionButton, EmptyState } from '@fluxuator/plugwright/ui'

import { TabTokensResponse } from '../lib/messages'
import { TokenRadar } from '../ui/token-radar'

interface PanelEmptyProps {
  data: TabTokensResponse
  onReload: () => void
  onOpenManual: () => void
}

/**
 * Same headings, icons and badges as the popup, so the same situation reads the same on both surfaces. The only action
 * is the waiting state's Reload page, which reloads the inspected page. The other states point to the popup instead.
 */
export function PanelEmpty({ data, onReload, onOpenManual }: PanelEmptyProps) {
  if (data.unsupported) {
    return (
      <EmptyState
        variant="panel"
        icon="globe"
        tone="inactive"
        title="Unsupported page"
        description="Automatic JWT detection is only available on supported HTTP and HTTPS websites."
        actions={<ActionButton tone="secondary" icon="code" label="Open manual decoder" onClick={onOpenManual} />}
      />
    )
  }
  if (!data.authorized) {
    return (
      <EmptyState
        variant="panel"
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
        variant="panel"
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
        variant="panel"
        icon="refresh"
        tone="attention"
        title="Reload required"
        description="Reload this page. Then JWT Radar can read its requests."
      />
    )
  }

  return (
    <EmptyState
      variant="panel"
      icon="activity"
      visual={<TokenRadar tokens={[]} animated />}
      title="Waiting for JWT tokens"
      description="Tokens will appear here as soon as they are detected."
      actions={<ActionButton tone="secondary" icon="refresh" label="Reload page" onClick={onReload} />}
      hint="You can also perform an action that sends an authenticated request."
    />
  )
}
