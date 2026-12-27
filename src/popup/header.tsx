import { SettingsButton } from '@fluxuator/plugwright/ui'

import { Logo } from '../ui/logo'

import styles from './header.module.scss'

export interface HeaderProps {
  onOpenSettings: () => void
}

/** The compact brand row, the same in every popup state. The website and its status sit above the footer instead. */
export function Header({ onOpenSettings }: HeaderProps) {
  return (
    <div className={`row ${styles['header-row']}`}>
      <div className={styles['brand']}>
        <Logo size={32} />
        <p className="title">JWT Radar</p>
      </div>
      <SettingsButton label="JWT Radar settings" onOpen={onOpenSettings} />
    </div>
  )
}
