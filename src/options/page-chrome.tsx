import { KofiLine, SettingsFooter, SettingsHeader, TrustBlock as CoreTrustBlock } from '@fluxuator/plugwright/settings'

import { LINKS } from '../lib/links'
import { Logo } from '../ui/logo'

interface PageHeaderProps {
  version: string
}

export function PageHeader({ version }: PageHeaderProps) {
  return (
    <SettingsHeader
      title="JWT Radar"
      tagline="Detect. Copy. Inspect."
      version={version}
      githubHref={LINKS.github}
      logo={<Logo size={48} />}
    />
  )
}

const PRIVACY_STATEMENTS = ['Local processing', 'No tracking', 'No telemetry']

export function TrustBlock() {
  return (
    <CoreTrustBlock
      title="Your tokens stay private."
      text="All processing happens locally. JWT Radar never sends your tokens or browsing data to external servers."
      checks={PRIVACY_STATEMENTS}
    />
  )
}

/** Shown only when a support URL is configured in lib/links.ts. */
export function SupportLine() {
  return LINKS.support ? <KofiLine appName="JWT Radar" href={LINKS.support} /> : null
}

export function FooterLinks() {
  return (
    <SettingsFooter
      links={[
        { href: LINKS.website, text: 'Website' },
        { href: LINKS.privacyPolicy, text: 'Privacy policy' },
      ]}
    />
  )
}
