import { followThemePreference, mirrorSystemTheme, trackInputModality } from '@fluxuator/plugwright/lib'
import { render } from 'preact'

import { App } from './app'

const app = document.querySelector<HTMLElement>('#app')

mirrorSystemTheme()
trackInputModality()
followThemePreference()

if (app) {
  render(<App version={chrome.runtime.getManifest().version} />, app)
}
