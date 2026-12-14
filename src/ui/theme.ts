import { REDUCED_MOTION_KEY, SYSTEM_DARK_KEY } from '../lib/appearance'
import { getPrefs, Theme } from '../lib/prefs'

/** Applies the theme preference. "system" removes the attribute so the CSS media query decides. */
export function applyTheme(theme: Theme): void {
  if (theme === 'system') {
    document.documentElement.removeAttribute('data-theme')
  } else {
    document.documentElement.dataset.theme = theme
  }
}

/**
 * Extension pages report the OS dark-mode flag, including live changes, so the service worker can
 * pick the matching toolbar icon set. The worker cannot read prefers-color-scheme itself.
 */
export function mirrorSystemTheme(): void {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const report = (): void => {
    void chrome.storage.local.set({ [SYSTEM_DARK_KEY]: query.matches, [REDUCED_MOTION_KEY]: motion.matches })
  }

  report()
  query.addEventListener('change', report)
  motion.addEventListener('change', report)
}

/** Re-applies the theme when the preference changes in another extension page. */
export function followThemePreference(): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && 'theme' in changes) {
      void getPrefs().then((prefs) => applyTheme(prefs.theme))
    }
  })
}
