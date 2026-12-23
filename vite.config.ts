import { chromeExtensionConfig } from '@fluxuator/plugwright/vite'

const root = import.meta.dirname

export default chromeExtensionConfig({
  root,
  entries: {
    background: 'src/background/index.ts',
    content: 'src/content/index.ts',
    popup: 'src/popup/popup.html',
    devtools: 'src/devtools/devtools.html',
    panel: 'src/panel/panel.html',
    options: 'src/options/options.html',
    offscreen: 'src/offscreen/offscreen.html',
  },
})
