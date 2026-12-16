import { Icon } from './icon'
import { IconName } from './icons'

/** Each tone maps to the classes that style it. Add a tone here, not as a new component. */
const TONE_CLASSES = {
  pause: 'ghost monitor-pause',
  resume: 'ghost monitor-resume',
  reload: 'primary centered',
  enable: 'primary centered',
  secondary: 'secondary',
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

/**
 * The onboarding action: a 52px graphite circle with its icon, and the label under it. The circle and the label are one
 * button, so a click on either runs the action and one Tab stop covers both. Both onboarding steps use it.
 */
export function OnboardingAction({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" className="onboarding-action" onClick={onClick}>
      <span className="onboarding-circle" aria-hidden="true">
        <Icon name={icon} className="onboarding-icon" />
      </span>
      <span className="onboarding-label">{label}</span>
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
