import { Icon } from '@fluxuator/plugwright/ui'

import { Status } from './view'

import styles from './site-status.module.scss'

export interface SiteStatusBarProps {
  hostname: string
  status: Status | null
}

/**
 * The website and its monitoring status as one full-width row above the footer: the host on the left, the status with
 * its own icon on the right. It is information only, with no menu and no action. The host takes every pixel the status
 * leaves and is cut with an ellipsis only when it must be; the status never shrinks. The full name is the tooltip.
 */
export function SiteStatusBar({ hostname, status }: SiteStatusBarProps) {
  return (
    <div className={styles['site-status']}>
      <span className={styles['site-host']}>
        <Icon name="globe" className={styles['site-icon']} />
        <span className={styles['site-host-name']} title={hostname}>
          {hostname}
        </span>
      </span>
      {status !== null && <StatusLabel status={status} />}
    </div>
  )
}

interface StatusLabelProps {
  status: Status
}

/**
 * Explicit text plus its own icon, so the state does not depend on colour. Scanning on is a radar, scanning off is a
 * amber pause icon (two bars), both static. Reload required and Not allowed keep their own icons.
 */
function StatusLabel({ status }: StatusLabelProps) {
  if (status === 'on') {
    return (
      <span className={`status-label ${styles['status-active']}`}>
        <Icon name="radar" className={styles['status-icon']} />
        <span>Scanning on</span>
      </span>
    )
  }
  if (status === 'reload') {
    return (
      <span className={`status-label ${styles['status-reload']}`}>
        <Icon name="refresh" className={styles['status-icon']} />
        <span>Reload required</span>
      </span>
    )
  }
  if (status === 'paused') {
    return (
      <span className={`status-label ${styles['status-paused']}`}>
        <Icon name="pause" className={styles['status-icon']} />
        <span>Scanning off</span>
      </span>
    )
  }

  // Not allowed yet: amber with its own icon, because the next step is the user's. Paused keeps its pause icon.
  return (
    <span className="status-label status-not-allowed">
      <Icon name="ban" className={styles['status-icon']} />
      <span>Not allowed</span>
    </span>
  )
}
