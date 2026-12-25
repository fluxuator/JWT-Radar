import { SettingsFooter, SettingsHeader, TrustBlock as CoreTrustBlock } from '@fluxuator/plugwright/settings'
import { Icon } from '@fluxuator/plugwright/ui'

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

/** Shown only when a support URL is configured in lib/links.ts. A plain link, no widgets or scripts. */
export function SupportLine() {
  if (!LINKS.support) {
    return null
  }

  return (
    <p className="support-line">
      <span>Enjoy using JWT Radar?</span>
      <a className="button primary support-button" href={LINKS.support} target="_blank" rel="noopener noreferrer">
        {/* Official Ko-fi cup, bundled with the extension. Nothing is loaded from ko-fi.com at runtime. */}
        <img className="kofi-mark" src="../icons/kofi/cup-border.png" alt="" aria-hidden="true" />
        <span>Support me on Ko-fi</span>
        <Icon name="external" className="external-mark" />
      </a>
    </p>
  )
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
