import { createRoot } from 'react-dom/client'

import { PanelApp } from './panel-app'

const root = document.querySelector<HTMLElement>('#app')

if (root) {
  createRoot(root).render(
    <PanelApp version={chrome.runtime.getManifest().version} tabId={chrome.devtools.inspectedWindow.tabId} />
  )
}
