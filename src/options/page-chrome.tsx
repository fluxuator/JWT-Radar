import { LINKS } from '../lib/links'
import { GitHubLink } from '../ui/github-link'
import { Icon } from '../ui/icon'
import { Logo } from '../ui/logo'

export function PageHeader({ version }: { version: string }) {
  return (
    <header className="settings-header">
      <Logo size={48} />
      <div>
        <h1>JWT Radar</h1>
        <p>Detect. Copy. Inspect.</p>
      </div>
      <div className="header-meta">
        <span className="version" title="Installed extension version">
          v{version}
        </span>
        <GitHubLink className="settings-github" iconClassName="settings-github-icon" />
      </div>
    </header>
  )
}

const PRIVACY_STATEMENTS = ['Local processing', 'No tracking', 'No telemetry']

export function TrustBlock() {
  return (
    <section className="trust">
      <div className="trust-heading">
        <Icon name="shieldCheck" className="trust-icon" />
        <h2>Your tokens stay private.</h2>
      </div>
      <p className="trust-text">
        All processing happens locally. JWT Radar never sends your tokens or browsing data to external servers.
      </p>
      <ul className="trust-checks">
        {PRIVACY_STATEMENTS.map((statement) => (
          <li key={statement}>
            <Icon name="check" className="check-icon" />
            <span>{statement}</span>
          </li>
        ))}
      </ul>
    </section>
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

/** Footer links are listed only when their real destination is configured. The repository is in the header. */
export function FooterLinks() {
  const links = [
    { href: LINKS.website, text: 'Website' },
    { href: LINKS.privacyPolicy, text: 'Privacy policy' },
  ].filter((link): link is { href: string; text: string } => link.href !== null)

  if (links.length === 0) {
    return <div />
  }

  return (
    <footer className="settings-footer">
      <nav className="footer-links" aria-label="Project links">
        {links.map((link) => (
          <a key={link.text} href={link.href} target="_blank" rel="noopener noreferrer">
            {link.text}
          </a>
        ))}
      </nav>
    </footer>
  )
}
