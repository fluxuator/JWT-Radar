import { Theme } from './prefs'

/** Theme that the toolbar icon set is drawn for. */
export type IconTheme = 'light' | 'dark'

/**
 * Icon set used when the resolved theme is unknown. The toolbar cannot read the browser's own colour
 * theme, so when the OS preference has not been seen yet, the light set (a slate square with bright
 * radar lines) is used. It stays readable on light and dark toolbars.
 */
export const FALLBACK_ICON_THEME: IconTheme = 'light'

/**
 * Resolves the toolbar icon set. `systemDark` is the OS preference mirrored from an extension page,
 * or undefined when no page has reported it yet.
 */
export function iconThemeFor(theme: Theme, systemDark: boolean | undefined): IconTheme {
  if (theme === 'light' || theme === 'dark') {
    return theme
  }
  if (systemDark === undefined) {
    return FALLBACK_ICON_THEME
  }

  return systemDark ? 'dark' : 'light'
}

/**
 * chrome.storage.local key holding the OS dark-mode flag. Extension pages write it because the
 * background service worker cannot read prefers-color-scheme.
 */
export const SYSTEM_DARK_KEY = 'systemDark'

/** chrome.storage.local key mirroring prefers-reduced-motion. The radar sweep stays off when it is set. */
export const REDUCED_MOTION_KEY = 'reducedMotion'
