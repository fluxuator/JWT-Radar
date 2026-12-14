import { LINKS } from '../lib/links'

import { Icon } from './icon'

/**
 * The GitHub mark linking to the public repository. Shared by the popup footer, the DevTools footer and the Settings
 * header, so the URL, the label and the focus behaviour are the same everywhere. The label is the tooltip and the
 * accessible name.
 */
export function GitHubLink({
  className,
  iconClassName,
  label = 'View on GitHub',
}: {
  className?: string
  iconClassName?: string
  label?: string
}) {
  return (
    <a
      className={className ? `github-link ${className}` : 'github-link'}
      href={LINKS.github}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={label}
    >
      <Icon name="github" className={iconClassName} />
    </a>
  )
}
