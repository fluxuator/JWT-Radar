import { Icon } from './icon'

export {
  ActionButton,
  BottomActions,
  PopupStateAction,
  StateCircle,
  type ActionTone,
  type OverlayGlyph,
} from '@fluxuator/plugwright/ui'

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
