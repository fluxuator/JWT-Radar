import { render } from 'preact'

import { trackInputModality } from '../ui/input-modality'
import { followThemePreference, mirrorSystemTheme } from '../ui/theme'

import { App } from './app'

const app = document.querySelector<HTMLElement>('#app')

mirrorSystemTheme()
trackInputModality()
followThemePreference()

if (app) {
  render(<App version={chrome.runtime.getManifest().version} />, app)
}
