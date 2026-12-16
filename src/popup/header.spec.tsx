// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'

import { Header } from './header'

describe(Header, () => {
  it('says Reload required while the page needs a reload, distinct from the Reload page action', () => {
    render(<Header hostname="example.com" status="reload" onOpenSettings={vi.fn()} />)

    expect(screen.getByText('Reload required')).toBeTruthy()
    expect(screen.queryByText('Monitoring')).toBeNull()
  })

  it('keeps the Monitoring label once tokens are read', () => {
    render(<Header hostname="example.com" status="on" onOpenSettings={vi.fn()} />)

    expect(screen.getByText('Monitoring')).toBeTruthy()
    expect(screen.queryByText('Reload')).toBeNull()
  })

  it('says Not allowed before the website is allowed', () => {
    render(<Header hostname="example.com" status="off" onOpenSettings={vi.fn()} />)

    expect(screen.getByText('Not allowed')).toBeTruthy()
    expect(screen.queryByText('Monitoring disabled')).toBeNull()
  })

  it('keeps the full hostname available on hover, for a name that is cut with an ellipsis', () => {
    const long = 'a-very-long-subdomain.of-some-internal-environment.example.com'

    render(<Header hostname={long} status="paused" onOpenSettings={vi.fn()} />)

    expect(screen.getByText(long).getAttribute('title')).toBe(long)
    expect(screen.getByText('Paused')).toBeTruthy()
  })
})
