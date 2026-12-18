// @vitest-environment jsdom
/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the status icons are aria-hidden SVG */
import { render, screen } from '@testing-library/react'

import { Header } from './header'
import { SiteStatusBar } from './site-status'

describe(Header, () => {
  it('shows the brand and the settings button, and no website', () => {
    render(<Header onOpenSettings={vi.fn()} />)

    expect(screen.getByText('JWT Radar')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'JWT Radar settings' })).toBeTruthy()
    expect(screen.queryByText('example.com')).toBeNull()
  })
})

describe(SiteStatusBar, () => {
  it('says Reload required while the page needs a reload, distinct from the Reload page action', () => {
    render(<SiteStatusBar hostname="example.com" status="reload" />)

    expect(screen.getByText('Reload required')).toBeTruthy()
    expect(screen.queryByText('Scanning on')).toBeNull()
  })

  it('says Scanning on while the site is read', () => {
    render(<SiteStatusBar hostname="example.com" status="on" />)

    expect(screen.getByText('Scanning on')).toBeTruthy()
    expect(screen.queryByText('Reload')).toBeNull()
  })

  it('says Not allowed before the website is allowed', () => {
    render(<SiteStatusBar hostname="example.com" status="off" />)

    expect(screen.getByText('Not allowed')).toBeTruthy()
    expect(screen.queryByText('Monitoring disabled')).toBeNull()
  })

  it('has no menu and no action: the bar is information only', () => {
    render(<SiteStatusBar hostname="example.com" status="on" />)

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('keeps the full hostname available on hover, for a name that is cut with an ellipsis', () => {
    const long = 'a-very-long-subdomain.of-some-internal-environment.example.com'

    render(<SiteStatusBar hostname={long} status="paused" />)

    expect(screen.getByText(long).getAttribute('title')).toBe(long)
    expect(screen.getByText('Scanning off')).toBeTruthy()
  })

  it('draws a radar for Scanning on and the sleep icon for Scanning off, both without an animation', () => {
    const { container, rerender } = render(<SiteStatusBar hostname="example.com" status="on" />)
    const icon = () => container.querySelector('.status-icon')

    expect(container.querySelectorAll('.status-active circle')).toHaveLength(2)
    expect(icon()?.getAttribute('class')).not.toContain('animate')

    rerender(<SiteStatusBar hostname="example.com" status="paused" />)

    // Three Z strokes, each a four-point polyline, and nothing else.
    expect(container.querySelectorAll('.status-paused polyline')).toHaveLength(3)
    expect(container.querySelectorAll('.status-paused circle, .status-paused line')).toHaveLength(0)
  })
})
