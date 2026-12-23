import { GitHubLink as CoreGitHubLink } from '@fluxuator/plugwright/ui'

import { LINKS } from '../lib/links'

/** Product wrapper that supplies the JWT Radar repository URL. */
export function GitHubLink({
  className,
  iconClassName,
  label = 'View on GitHub',
}: {
  className?: string
  iconClassName?: string
  label?: string
}) {
  return <CoreGitHubLink href={LINKS.github} className={className} iconClassName={iconClassName} label={label} />
}
