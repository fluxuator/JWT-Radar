import { Icon } from './icon'
import { IconName } from './icons'

/** Each tone maps to the classes that style it. Add a tone here, not as a new component. */
const TONE_CLASSES = {
  pause: 'ghost monitor-pause',
  resume: 'ghost monitor-resume',
  reload: 'primary centered',
  // Amber: the one action that is needed before anything works. Reload keeps the graphite primary style.
  enable: 'primary centered attention',
} as const

export type ActionTone = keyof typeof TONE_CLASSES

/** The one popup action button: an icon, a label and a tone. Every state builds its actions from this. */
export function ActionButton({
  tone,
  icon,
  label,
  onClick,
}: {
  tone: ActionTone
  icon: IconName
  label: string
  onClick: () => void
}) {
  return (
    <button type="button" className={`button ${TONE_CLASSES[tone]}`} onClick={onClick}>
      <Icon name={icon} className="button-icon" />
      {label}
    </button>
  )
}

/** Settings is icon-only, so it keeps its own markup: a 32px hit area with an accessible name and a tooltip. */
export function SettingsButton({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <button
      type="button"
      className="button icon settings-button"
      aria-label="JWT Radar settings"
      title="Settings"
      onClick={onOpenSettings}
    >
      <Icon name="gear" className="button-icon" />
    </button>
  )
}

export function ManageWebsitesLink({ onManage }: { onManage: () => void }) {
  return (
    <button type="button" className="link secondary" onClick={onManage}>
      Manage allowed websites
    </button>
  )
}
