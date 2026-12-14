/**
 * External links shown in the extension. A null value hides the link, so nothing is shown until its real public URL
 * is verified. The source repository is private, so there is no repository or issue tracker link.
 */
export const LINKS: {
  website: string | null
  github: string
  privacyPolicy: string | null
  support: string | null
  /** Public support address. If it is ever set to null, Contact support opens the contact details page instead. */
  supportEmail: string | null
  /** The Legal Notice, which lists the contact details. */
  contactPage: string
} = {
  website: 'https://www.shkodiak.com/',
  /** The public source repository, linked from the footer icon. */
  github: 'https://github.com/fluxuator/JWT-Radar',
  privacyPolicy: 'https://www.shkodiak.com/jwt-radar/privacy/',
  support: 'https://ko-fi.com/fluxuator',
  supportEmail: 'fluxuator@gmail.com',
  contactPage: 'https://www.shkodiak.com/imprint',
}

export const SUPPORT_SUBJECT = 'JWT Radar - Support request'

/** The link behind Contact support: a pre-addressed email when an address is set, the contact page otherwise. */
export function contactHref(): string {
  return LINKS.supportEmail === null
    ? LINKS.contactPage
    : `mailto:${LINKS.supportEmail}?subject=${encodeURIComponent(SUPPORT_SUBJECT)}`
}
