// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/preact'

import { LINKS } from '../lib/links'
import { FooterLinks, PageHeader } from '../options/page-chrome'

import { Footer } from './footer'
import { GitHubLink } from './github-link'

describe('GitHubLink', () => {
  it('opens the repository from the shared link in a new tab, with a tooltip and an accessible name', () => {
    render(<GitHubLink />)

    const link = screen.getByRole('link', { name: 'View on GitHub' })

    expect(link.getAttribute('href')).toBe(LINKS.github)
    expect(link.getAttribute('title')).toBe('View on GitHub')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('uses the label it is given', () => {
    render(<GitHubLink label="View source on GitHub" />)

    expect(screen.getByRole('link', { name: 'View source on GitHub' }).getAttribute('title')).toBe(
      'View source on GitHub'
    )
  })
})

describe('Footer', () => {
  it('shows the version and links to the repository', () => {
    render(<Footer version="9.9.9" />)

    expect(screen.getByText('v9.9.9')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'View source on GitHub' }).getAttribute('href')).toBe(LINKS.github)
  })
})

describe('PageHeader', () => {
  it('shows the version and the repository link in the header', () => {
    render(<PageHeader version="9.9.9" />)

    const header = within(screen.getByRole('banner'))

    expect(header.getByText('v9.9.9')).toBeTruthy()
    expect(header.getByRole('link', { name: 'View on GitHub' }).getAttribute('href')).toBe(LINKS.github)
  })
})

describe('FooterLinks', () => {
  it('lists the project page and the privacy policy, and leaves the repository to the header', () => {
    render(<FooterLinks />)

    expect(screen.getByRole('link', { name: 'Website' }).getAttribute('href')).toBe(LINKS.website)
    expect(screen.getByRole('link', { name: 'Privacy policy' }).getAttribute('href')).toBe(LINKS.privacyPolicy)
    expect(screen.queryByRole('link', { name: /github/i })).toBeNull()
  })
})
