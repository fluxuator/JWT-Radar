import { GitHubLink as CoreGitHubLink } from '@fluxuator/plugwright/ui'

import { LINKS } from '../lib/links'

interface GitHubLinkProps {
  className?: string
  iconClassName?: string
  label?: string
}

/** Product wrapper that supplies the JWT Radar repository URL. */
export function GitHubLink({ className, iconClassName, label = 'View on GitHub' }: GitHubLinkProps) {
  return <CoreGitHubLink href={LINKS.github} className={className} iconClassName={iconClassName} label={label} />
}
