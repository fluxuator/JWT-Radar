import { GitHubLink } from './github-link'
import { Icon } from './icon'

const FOOTER_TEXT = 'Local processing only.'

/** Shared by the popup and the DevTools panel: privacy line, installed version and the source link. */
export function Footer({ version }: { version: string }) {
  return (
    <div className="footer">
      <span className="footer-privacy">
        <Icon name="shieldCheck" className="footer-icon status-privacy" />
        <span>{FOOTER_TEXT}</span>
      </span>
      <span className="footer-meta">
        <span className="footer-version" title="Installed extension version">
          v{version}
        </span>
        <GitHubLink label="View source on GitHub" iconClassName="footer-icon" />
      </span>
    </div>
  )
}
