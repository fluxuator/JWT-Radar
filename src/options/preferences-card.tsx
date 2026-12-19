import { Prefs, setPrefs, Theme } from '../lib/prefs'
import { Icon } from '../ui/icon'
import { applyTheme } from '../ui/theme'

import { PrefItem, Toggle } from './controls'

export function PreferencesCard({ prefs }: { prefs: Prefs }) {
  return (
    <section className="card">
      <div className="card-title">
        <Icon name="gear" className="card-icon card-icon-muted" />
        <span>Preferences</span>
      </div>
      <PrefItem
        title="Quick Copy feedback"
        hint="Show a message on the page after a keyboard shortcut copies a token."
        control={
          <Toggle
            label="Quick Copy feedback"
            checked={prefs.quickCopyFeedback}
            onChange={(value) => void setPrefs({ quickCopyFeedback: value })}
          />
        }
      />
      <PrefItem
        title="Radar animation"
        hint="One sweep when JWT Radar detects the first token. Off when your system asks for reduced motion."
        control={
          <Toggle
            label="Radar animation"
            checked={prefs.animateOnDetection}
            onChange={(value) => void setPrefs({ animateOnDetection: value })}
          />
        }
      />
      <PrefItem
        title="Show token count"
        hint="Show the token count on the toolbar icon."
        control={
          <Toggle
            label="Show token count"
            checked={prefs.showTokenCount}
            onChange={(value) => void setPrefs({ showTokenCount: value })}
          />
        }
      />
      <PrefItem
        title="Hide expired tokens"
        hint="Hide expired tokens in the popup. DevTools still shows them."
        control={
          <Toggle
            label="Hide expired tokens"
            checked={prefs.hideExpiredTokens}
            onChange={(value) => void setPrefs({ hideExpiredTokens: value })}
          />
        }
      />
      <div className="pref-item pref-stacked pref-last">
        <div className="pref-title">Appearance</div>
        <AppearanceControl current={prefs.theme} />
      </div>
      <p className="pref-hint" aria-live="polite" />
    </section>
  )
}

const APPEARANCE: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/**
 * Appearance as a segmented radio group. The selected option is the stored preference, and the preference is
 * applied to this page at once. Other extension pages follow the same stored value on their next read.
 */
function AppearanceControl({ current }: { current: Theme }) {
  const choose = (theme: Theme): void => {
    applyTheme(theme)
    void setPrefs({ theme })
  }

  return (
    <div className="segmented" role="radiogroup" aria-label="Appearance">
      {APPEARANCE.map((option) => (
        <label key={option.value} className="segment">
          <input
            type="radio"
            name="appearance"
            value={option.value}
            checked={current === option.value}
            onChange={() => choose(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  )
}
