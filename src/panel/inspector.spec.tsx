// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ClaimsTable, TokenInspector } from './inspector'

const ZONE = 'Europe/Berlin'

function base64Url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
}

const HEADER = base64Url({ alg: 'HS256', typ: 'JWT' })
const PAYLOAD = { iss: 'https://demo.example.invalid', sub: 'demo-user', exp: 4102444800, role: 'admin' }
const TOKEN = [HEADER, base64Url(PAYLOAD), 'c2ln'].join('.')

const ITEM = {
  token: TOKEN,
  sources: ['local-storage'],
  names: ['auth.token'],
  firstSeen: 1,
  lastSeen: 2,
} as unknown as Parameters<typeof TokenInspector>[0]['item']

const PRESENTATION = {
  fingerprint: '0123456789abcdef',
  title: 'auth.token',
  secondary: '01234567 · Local storage',
  sources: 'Local storage',
}

beforeEach(() => {
  // The countdown hook reads the pending cleanup and the clipboard timeout from extension storage.
  globalThis.chrome = {
    storage: {
      session: { get: () => Promise.resolve({}) },
      local: { get: () => Promise.resolve({}) },
      onChanged: { addListener: () => undefined, removeListener: () => undefined },
    },
  } as unknown as typeof chrome
})

/** Opens a collapsed section by its title, the way a user would, so its content is in the DOM. */
const expand = async (title: string) => {
  const toggle = screen.getByRole('button', { name: new RegExp(`^${title}`) })

  if (toggle.getAttribute('aria-expanded') === 'false') {
    await userEvent.click(toggle)
  }
}

// The countdown hook reads extension storage asynchronously. Flushing those reads inside act keeps every
// state update in the test, so none lands outside act.
const renderInspector = async () => {
  render(<TokenInspector item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />)
  await act(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
  )
}

describe('ClaimsTable', () => {
  it('hides unset registered claims behind a control that counts them', async () => {
    render(<ClaimsTable payload={PAYLOAD} zone={ZONE} />)

    // Role queries skip hidden content, so the unset rows only count once the control opens them.
    expect(screen.queryAllByRole('row', { name: /not set/ })).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Show unset claims (4)' }).getAttribute('aria-expanded')).toBe('false')

    await userEvent.click(screen.getByRole('button', { name: 'Show unset claims (4)' }))

    expect(screen.getAllByRole('row', { name: /not set/ })).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Hide unset claims (4)' })).toBeTruthy()
  })

  it('shows claims that are present with a falsy value, and does not list them as unset', () => {
    const payload = { iss: '', sub: null, aud: 0, jti: false, custom: [] }

    render(<ClaimsTable payload={payload} zone={ZONE} />)

    for (const name of ['iss', 'sub', 'aud', 'jti', 'custom']) {
      expect(screen.getByRole('rowheader', { name })).toBeTruthy()
    }
    expect(screen.getByRole('button', { name: 'Show unset claims (3)' })).toBeTruthy()
  })

  it('shows custom claim values as the token has them', () => {
    render(<ClaimsTable payload={PAYLOAD} zone={ZONE} />)

    expect(screen.getByText('"admin"')).toBeTruthy()
  })

  it('shows the original timestamp with a readable time, and the zone once above the table', () => {
    render(<ClaimsTable payload={{ exp: 4102444800 }} zone={ZONE} />)

    const row = screen.getByRole('row', { name: /^exp/ })

    expect(within(row).getByText('4102444800')).toBeTruthy()
    expect(within(row).getByText('2100-01-01 01:00')).toBeTruthy()
    expect(within(row).queryByText(/Europe\/Berlin/)).toBeNull()
    expect(screen.getByText(`Time zone: ${ZONE}`)).toBeTruthy()
  })

  it('shows no time zone when the token has no time claims', () => {
    render(<ClaimsTable payload={{ iss: 'a' }} zone={ZONE} />)

    expect(screen.queryByText(/Time zone/)).toBeNull()
  })

  it('says so when a time claim is not a valid timestamp', () => {
    render(<ClaimsTable payload={{ iat: 'yesterday' }} zone={ZONE} />)

    expect(screen.getByText('Not a valid timestamp')).toBeTruthy()
  })

  it('has no hidden control when every registered claim is set', () => {
    const all = { iss: 'a', sub: 'b', aud: 'c', exp: 1, iat: 1, nbf: 1, jti: 'd' }

    render(<ClaimsTable payload={all} zone={ZONE} />)

    expect(screen.queryByRole('button', { name: /unset claims/ })).toBeNull()
  })
})

describe('TokenInspector', () => {
  it('names the token like the popup and shows source and algorithm as secondary text', async () => {
    await renderInspector()

    expect(screen.getByRole('heading', { name: 'auth.token' })).toBeTruthy()
    expect(screen.getByText('01234567 · Local storage · HS256')).toBeTruthy()
    expect(screen.queryByText(/latest first/)).toBeNull()
  })

  it('says the token decoded and that its signature was not verified', async () => {
    await renderInspector()

    expect(screen.getByText('Decoded successfully')).toBeTruthy()
    expect(screen.getByText('Signature not verified')).toBeTruthy()
  })

  it('has only the Decoded and Claims tabs', async () => {
    await renderInspector()

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Decoded', 'Claims'])
  })

  it('keeps the raw token out of the DOM until the Raw JWT section is expanded', async () => {
    await renderInspector()

    const toggle = screen.getByRole('button', { name: 'Raw JWT' })

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText(HEADER)).toBeNull()

    await userEvent.click(toggle)

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText(HEADER)).toBeTruthy()
    expect(screen.getByText(HEADER).className).toBe('raw-part-header')
  })

  it('collapses the Raw JWT section again when the selected token changes', async () => {
    const { rerender } = render(<TokenInspector item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />)

    await userEvent.click(screen.getByRole('button', { name: 'Raw JWT' }))
    expect(screen.getByText(HEADER)).toBeTruthy()

    const other = { ...ITEM, token: [HEADER, base64Url({ sub: 'other-user' }), 'b3RoZXI'].join('.') }

    rerender(<TokenInspector item={other} presentation={PRESENTATION} tokens={[other]} />)

    expect(screen.getByRole('button', { name: 'Raw JWT' }).getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText(HEADER)).toBeNull()
  })

  it('moves between tabs with the arrow keys', async () => {
    await renderInspector()

    await userEvent.click(screen.getByRole('tab', { name: 'Decoded' }))
    await userEvent.keyboard('{ArrowRight}')

    expect(screen.getByRole('tab', { name: 'Claims' }).getAttribute('aria-selected')).toBe('true')

    await userEvent.keyboard('{ArrowLeft}')

    expect(screen.getByRole('tab', { name: 'Decoded' }).getAttribute('aria-selected')).toBe('true')
  })

  it('expands Header, Payload and Timestamps, and collapses the rest by default', async () => {
    await renderInspector()

    const expanded = (name: RegExp) => screen.getByRole('button', { name }).getAttribute('aria-expanded')

    expect(expanded(/^Header/)).toBe('true')
    expect(expanded(/^Payload/)).toBe('true')
    expect(expanded(/^Timestamps/)).toBe('true')
    expect(expanded(/^Signature/)).toBe('false')
    expect(expanded(/^History/)).toBe('false')
    expect(expanded(/^Token comparison/)).toBe('false')
    expect(expanded(/^Raw JWT/)).toBe('false')
  })
})

describe(TokenInspector, () => {
  // Synthetic token with the same claims except sub and role, and one with the same claims and another signature.
  const OTHER_TOKEN = [HEADER, base64Url({ ...PAYLOAD, sub: 'other-user', role: 'viewer' }), 'c2ln'].join('.')
  const SAME_CLAIMS_TOKEN = [HEADER, base64Url(PAYLOAD), 'c2lh'].join('.')
  const other = { ...ITEM, token: OTHER_TOKEN }
  const same = { ...ITEM, token: SAME_CLAIMS_TOKEN }
  const flush = (): Promise<void> =>
    new Promise((resolve) => {
      setTimeout(resolve, 0)
    })

  it('shows the claims that differ to the right of a compact picker', async () => {
    render(<TokenInspector item={ITEM} presentation={PRESENTATION} tokens={[ITEM, other]} />)
    await expand('Token comparison')
    await act(flush)

    expect(screen.getByText('Choose a token to see the claims that differ.')).toBeTruthy()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Compare with token' }), OTHER_TOKEN)

    expect(screen.queryByText('Choose a token to see the claims that differ.')).toBeNull()

    // The claims table comes first in the panel, the difference table is the last one.
    const tables = screen.getAllByRole('table')
    const diff = within(tables[tables.length - 1])

    expect(diff.getByText('sub')).toBeTruthy()
    expect(diff.getByText('role')).toBeTruthy()
  })

  it('says the claims are the same when only the signature differs', async () => {
    render(<TokenInspector item={ITEM} presentation={PRESENTATION} tokens={[ITEM, same]} />)
    await expand('Token comparison')
    await act(flush)

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Compare with token' }), SAME_CLAIMS_TOKEN)

    expect(screen.getByText('Same claims.')).toBeTruthy()
  })
})

describe(TokenInspector, () => {
  const OTHER_TOKEN = [HEADER, base64Url({ ...PAYLOAD, sub: 'other-user', role: 'viewer' }), 'c2ln'].join('.')
  const other = { ...ITEM, token: OTHER_TOKEN }
  const flush = (): Promise<void> =>
    new Promise((resolve) => {
      setTimeout(resolve, 0)
    })

  it('shows the history as a table with one row for the token', async () => {
    render(<TokenInspector item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />)
    await expand('History')
    await act(flush)

    expect(screen.getByRole('columnheader', { name: 'Source' })).toBeTruthy()
    expect(screen.getByRole('columnheader', { name: 'First seen' })).toBeTruthy()
    expect(screen.getByRole('columnheader', { name: 'Last seen' })).toBeTruthy()
    expect(screen.getByRole('cell', { name: 'Local storage' })).toBeTruthy()
  })

  it('lists only the other tokens as candidates, and counts the changes in the section header', async () => {
    render(<TokenInspector item={ITEM} presentation={PRESENTATION} tokens={[ITEM, other]} />)
    await expand('Token comparison')
    await act(flush)

    const candidates = screen.getByRole('group', { name: 'Compare with token' })

    expect(within(candidates).getAllByRole('button')).toHaveLength(1)

    await userEvent.click(within(candidates).getByRole('button'))

    expect(screen.getByText('2 changed')).toBeTruthy()
    expect(screen.getAllByRole('img', { name: 'changed' })).toHaveLength(2)
  })

  it('marks an added and a removed claim with their own symbols and counts', async () => {
    const scoped = [
      HEADER,
      base64Url({ iss: PAYLOAD.iss, sub: PAYLOAD.sub, exp: PAYLOAD.exp, scope: 'read' }),
      'c2ln',
    ].join('.')

    render(<TokenInspector item={ITEM} presentation={PRESENTATION} tokens={[ITEM, { ...ITEM, token: scoped }]} />)
    await expand('Token comparison')
    await act(flush)

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Compare with token' }), scoped)

    expect(screen.getByText('1 added')).toBeTruthy()
    expect(screen.getByText('1 removed')).toBeTruthy()
    expect(screen.getAllByRole('img', { name: 'added' })).toHaveLength(1)
    expect(screen.getAllByRole('img', { name: 'removed' })).toHaveLength(1)
  })

  it('names the candidates from their presentation when one is given', async () => {
    const named = new Map([
      [
        OTHER_TOKEN,
        {
          fingerprint: 'abcd1234',
          title: 'Named token',
          secondary: 'abcd1234 · Local storage',
          sources: 'Local storage',
        },
      ],
    ])

    render(<TokenInspector item={ITEM} presentation={PRESENTATION} tokens={[ITEM, other]} presentations={named} />)
    await expand('Token comparison')
    await act(flush)

    expect(screen.getByRole('button', { name: /Named token/ })).toBeTruthy()
  })
})
