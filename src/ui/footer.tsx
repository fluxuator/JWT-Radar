import { Footer as CoreFooter } from '@fluxuator/plugwright/ui'

import { LINKS } from '../lib/links'

const FOOTER_TEXT = 'Local processing only.'

/** Shared by the popup and the DevTools panel: privacy line, installed version and the source link. */
export function Footer({ version }: { version: string }) {
  return <CoreFooter version={version} githubHref={LINKS.github} privacyText={FOOTER_TEXT} />
}
