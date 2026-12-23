import { render } from 'preact'

import { PanelApp } from './panel-app'

const root = document.querySelector<HTMLElement>('#app')

if (root) {
  render(
    <PanelApp version={chrome.runtime.getManifest().version} tabId={chrome.devtools.inspectedWindow.tabId} />,
    root
  )
}
