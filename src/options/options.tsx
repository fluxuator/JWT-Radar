import { followThemePreference, mirrorSystemTheme, trackInputModality } from '@fluxuator/plugwright/lib'
import { render } from 'preact'

import { OptionsPage } from './options-page'

const app = document.querySelector<HTMLElement>('#app')

mirrorSystemTheme()
trackInputModality()
followThemePreference()

if (app) {
  render(<OptionsPage version={chrome.runtime.getManifest().version} />, app)
}
