import { SettingsButton } from '../ui/buttons'
import { Icon } from '../ui/icon'
import { Logo } from '../ui/logo'

import { Status } from './view'

export interface HeaderProps {
  hostname: string | null
  status: Status | null
  onOpenSettings: () => void
}

export function Header({ hostname, status, onOpenSettings }: HeaderProps) {
  return (
    <div className="stack">
      <div className="row header-row">
        <div className="brand">
          <Logo size={32} />
          <p className="title">JWT Radar</p>
        </div>
        <SettingsButton onOpenSettings={onOpenSettings} />
      </div>
      {hostname !== null && (
        <div className="site-status">
          <span className="site-host">
            <Icon name="globe" className="site-icon" />
            <span className="site-host-name" title={hostname}>
              {hostname}
            </span>
          </span>
          {status !== null && <StatusLabel status={status} />}
        </div>
      )}
    </div>
  )
}

/** Explicit text plus its own icon, so the state does not depend on colour. */
function StatusLabel({ status }: { status: Status }) {
  if (status === 'on') {
    return (
      <span className="status-label status-active">
        <Icon name="activity" className="status-icon" />
        <span>Monitoring</span>
      </span>
    )
  }
  if (status === 'reload') {
    return (
      <span className="status-label status-reload">
        <Icon name="refresh" className="status-icon" />
        <span>Reload required</span>
      </span>
    )
  }
  if (status === 'paused') {
    return (
      <span className="status-label status-paused">
        <Icon name="pause" className="status-icon" />
        <span>Paused</span>
      </span>
    )
  }

  // Not allowed yet: amber with its own icon, because the next step is the user's. Paused keeps its pause icon.
  return (
    <span className="status-label status-not-allowed">
      <Icon name="ban" className="status-icon" />
      <span>Not allowed</span>
    </span>
  )
}
