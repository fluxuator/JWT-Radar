// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/preact'
import userEvent from '@testing-library/user-event'

import { hasJwtShape } from '../lib/jwt'
import { TokenListItem } from '../lib/messages'

import { ClaimsTable } from './claims-table'
import { TokenInspector } from './inspector'
import { ManualDecoder } from './inspector-types'
import { useClipboardFeedback } from './use-clipboard-feedback'

vi.mock('@fluxuator/plugwright/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  copyText: vi.fn(() => Promise.resolve(true)),
}))

const IDLE = { countdown: null, cleared: false }

vi.mock('./use-clipboard-feedback', () => ({ useClipboardFeedback: vi.fn(() => IDLE) }))

const ZONE = 'Europe/Berlin'

function base64Url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
}

const HEADER = base64Url({ alg: 'HS256', typ: 'JWT' })
const PAYLOAD = {
  iss: 'https://demo.example.invalid',
  sub: 'demo-user',
  exp: 4102444800,
  role: 'admin',
}
const TOKEN = [HEADER, base64Url(PAYLOAD), 'c2ln'].join('.')

const ITEM = {
  token: TOKEN,
  sources: ['local-storage'],
  names: ['auth.token'],
  firstSeen: 1,
  lastSeen: 2,
} as unknown as TokenListItem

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
      session: {
        get: () => Promise.resolve({}),
      },
      local: {
        get: () => Promise.resolve({}),
      },
      onChanged: {
        addListener: () => undefined,
        removeListener: () => undefined,
      },
    },
    runtime: { sendMessage: () => Promise.resolve() },
    devtools: {
      inspectedWindow: {
        tabId: 1,
      },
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
  render(<TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />)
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
    const payload = {
      iss: '',
      sub: null,
      aud: 0,
      jti: false,
      custom: [],
    }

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
    const all = {
      iss: 'a',
      sub: 'b',
      aud: 'c',
      exp: 1,
      iat: 1,
      nbf: 1,
      jti: 'd',
    }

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
    const { rerender } = render(
      <TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />
    )

    await userEvent.click(screen.getByRole('button', { name: 'Raw JWT' }))
    expect(screen.getByText(HEADER)).toBeTruthy()

    const other = { ...ITEM, token: [HEADER, base64Url({ sub: 'other-user' }), 'b3RoZXI'].join('.') }

    rerender(<TokenInspector mode="detected" item={other} presentation={PRESENTATION} tokens={[other]} />)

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
  const OTHER_TOKEN = [
    HEADER,
    base64Url({
      ...PAYLOAD,
      sub: 'other-user',
      role: 'viewer',
    }),
    'c2ln',
  ].join('.')
  const SAME_CLAIMS_TOKEN = [HEADER, base64Url(PAYLOAD), 'c2lh'].join('.')
  const other = { ...ITEM, token: OTHER_TOKEN }
  const same = { ...ITEM, token: SAME_CLAIMS_TOKEN }
  const flush = (): Promise<void> =>
    new Promise((resolve) => {
      setTimeout(resolve, 0)
    })

  it('shows the claims that differ to the right of a compact picker', async () => {
    render(<TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM, other]} />)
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
    render(<TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM, same]} />)
    await expand('Token comparison')
    await act(flush)

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Compare with token' }), SAME_CLAIMS_TOKEN)

    expect(screen.getByText('Same claims.')).toBeTruthy()
  })
})

describe(TokenInspector, () => {
  const OTHER_TOKEN = [
    HEADER,
    base64Url({
      ...PAYLOAD,
      sub: 'other-user',
      role: 'viewer',
    }),
    'c2ln',
  ].join('.')
  const other = { ...ITEM, token: OTHER_TOKEN }
  const flush = (): Promise<void> =>
    new Promise((resolve) => {
      setTimeout(resolve, 0)
    })

  it('shows the history as three labelled rows, so it fits beside the timestamps', async () => {
    render(<TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />)
    await expand('History')
    await act(flush)

    expect(screen.getByRole('rowheader', { name: 'Source' })).toBeTruthy()
    expect(screen.getByRole('rowheader', { name: 'First seen' })).toBeTruthy()
    expect(screen.getByRole('rowheader', { name: 'Last seen' })).toBeTruthy()
    expect(screen.getByRole('cell', { name: 'Local storage' })).toBeTruthy()
    expect(screen.queryByRole('columnheader', { name: 'First seen' })).toBeNull()
  })

  it('shows the raw timestamp of each time claim in its own column, and no copy button', async () => {
    render(<TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />)
    await act(flush)

    const row = screen.getByRole('row', { name: /Expires at/ })

    expect(within(row).getByRole('cell', { name: '4102444800' })).toBeTruthy()
    expect(within(row).queryByRole('button')).toBeNull()
    expect(screen.getByRole('columnheader', { name: 'Raw value' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Copy exp' })).toBeNull()
  })

  it('puts Timestamps and History in one shared row of the layout', async () => {
    const { container } = render(
      <TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />
    )

    await act(flush)

    /* eslint-disable testing-library/no-container, testing-library/no-node-access -- the layout wrapper has no role */
    const pair = container.querySelector('.inspector-pair')

    expect(pair?.querySelectorAll(':scope > .inspector-section')).toHaveLength(2)
    /* eslint-enable testing-library/no-container, testing-library/no-node-access */
    expect(within(pair as HTMLElement).getByRole('button', { name: /^Timestamps/ })).toBeTruthy()
    expect(within(pair as HTMLElement).getByRole('button', { name: /^History/ })).toBeTruthy()
  })

  it('lists only the other tokens as candidates, and counts the changes in the section header', async () => {
    render(<TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM, other]} />)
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
      base64Url({
        iss: PAYLOAD.iss,
        sub: PAYLOAD.sub,
        exp: PAYLOAD.exp,
        scope: 'read',
      }),
      'c2ln',
    ].join('.')

    render(
      <TokenInspector
        mode="detected"
        item={ITEM}
        presentation={PRESENTATION}
        tokens={[ITEM, { ...ITEM, token: scoped }]}
      />
    )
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

    render(
      <TokenInspector
        mode="detected"
        item={ITEM}
        presentation={PRESENTATION}
        tokens={[ITEM, other]}
        presentations={named}
      />
    )
    await expand('Token comparison')
    await act(flush)

    expect(screen.getByRole('button', { name: /Named token/ })).toBeTruthy()
  })
})

const manualProps = (overrides: Partial<ManualDecoder> = {}): ManualDecoder => ({
  input: '',
  decoded: null,
  failed: false,
  onInput: () => undefined,
  onDecode: () => undefined,
  onClear: () => undefined,
  copyId: null,
  onCopied: () => undefined,
  ...overrides,
})

const isDisabled = (name: string): boolean => screen.getByRole('button', { name }).hasAttribute('disabled')

describe('TokenInspector in manual mode', () => {
  it('shows the manual header and the editable Raw JWT field, with Claims disabled until a decode', () => {
    render(<TokenInspector mode="manual" manual={manualProps()} />)

    expect(screen.getByRole('heading', { name: 'Manual decoder' })).toBeTruthy()
    expect(screen.getByText('Paste a JWT to decode and inspect its contents.')).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Raw JWT' }).hasAttribute('readonly')).toBe(false)
    expect(screen.getByRole('tab', { name: 'Claims' }).hasAttribute('disabled')).toBe(true)
    expect(screen.queryByText('Decoded successfully')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Copy token' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Header/ })).toBeNull()
  })

  it('disables Decode for whitespace-only input and keeps Clear enabled', () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: ' \t\n ' })} />)

    expect(isDisabled('Decode')).toBe(true)
    expect(isDisabled('Clear')).toBe(false)
  })

  it('renders decoded claim values as text, never as markup', () => {
    const hostile = [HEADER, base64Url({ sub: '<img src=x onerror=alert(1)>' }), 'c2ln'].join('.')

    render(<TokenInspector mode="manual" manual={manualProps({ input: hostile, decoded: hostile })} />)

    expect(screen.getAllByText(/onerror=alert/).length).toBeGreaterThan(0)
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('puts Copy token in the Raw JWT toolbar, and copying leaves the collapsed section collapsed', async () => {
    await renderInspector()

    expect(screen.getAllByRole('button', { name: 'Copy token' })).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Copy token' }))

    expect(screen.getByRole('button', { name: 'Raw JWT' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('disables Decode and Clear while the input is empty, and enables both once it has text', () => {
    const { rerender } = render(<TokenInspector mode="manual" manual={manualProps()} />)

    expect(isDisabled('Decode')).toBe(true)
    expect(isDisabled('Clear')).toBe(true)

    rerender(<TokenInspector mode="manual" manual={manualProps({ input: TOKEN })} />)

    expect(isDisabled('Decode')).toBe(false)
    expect(isDisabled('Clear')).toBe(false)
  })

  it('shows the decoded token with the shared sections, and without History or Token comparison', () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: TOKEN, decoded: TOKEN })} />)

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Decoded', 'Claims'])
    expect(screen.getByText('Decoded successfully')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /History/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Token comparison/ })).toBeNull()
  })

  it('puts the Raw JWT section first and leaves it expanded', () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: TOKEN, decoded: TOKEN })} />)

    const toggles = screen.getAllByRole('button').filter((button) => button.hasAttribute('aria-expanded'))

    expect(toggles[0].textContent).toContain('Raw JWT')
    expect(toggles[0].getAttribute('aria-expanded')).toBe('true')
  })

  it('shows a failed decode inline, and keeps the tabs in place', () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: 'not-a-token', failed: true })} />)

    expect(screen.getByText('Invalid JWT. Check the token format and try again.')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Claims' }).hasAttribute('disabled')).toBe(true)
  })

  it('marks the Raw JWT field invalid and links it to the message after a failed decode', () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: 'not-a-token', failed: true })} />)

    const field = screen.getByRole('textbox', { name: 'Raw JWT' })
    const message = screen.getByRole('alert')

    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(message.id).not.toBe('')
    expect(field.getAttribute('aria-describedby')).toBe(message.id)
  })

  it('leaves the field valid, with no message, before any failed decode', () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: 'not-a-token' })} />)

    expect(screen.getByRole('textbox', { name: 'Raw JWT' }).hasAttribute('aria-invalid')).toBe(false)
    expect(screen.queryByText('Invalid JWT. Check the token format and try again.')).toBeNull()
  })

  it('colours a token with the JWT shape, and leaves other text in the neutral colour', () => {
    const { container, rerender } = render(<TokenInspector mode="manual" manual={manualProps({ input: 'a.b.c' })} />)

    expect(container.innerHTML).toContain('raw-field-colored')

    rerender(<TokenInspector mode="manual" manual={manualProps({ input: '<img src=x onerror=alert(1)>' })} />)

    expect(container.innerHTML).not.toContain('raw-field-colored')
    expect(container.innerHTML).not.toContain('raw-part-')
  })

  it('calls the handlers for typing, Decode and Clear', async () => {
    const onInput = vi.fn()
    const onDecode = vi.fn()
    const onClear = vi.fn()

    render(
      <TokenInspector
        mode="manual"
        manual={manualProps({
          input: TOKEN,
          onInput,
          onDecode,
          onClear,
        })}
      />
    )

    await userEvent.type(screen.getByRole('textbox', { name: 'Raw JWT' }), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Decode' }))
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

    expect(onInput).toHaveBeenCalledWith(`${TOKEN}x`)
    expect(onDecode).toHaveBeenCalledOnce()
    expect(onClear).toHaveBeenCalledOnce()
  })

  it('keeps the detected Raw JWT field read-only and without actions', async () => {
    await renderInspector()

    await userEvent.click(screen.getByRole('button', { name: 'Raw JWT' }))

    expect(screen.getByRole('textbox', { name: 'Raw JWT' }).getAttribute('readonly')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Decode' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  })
})

describe('TokenInspector edge cases', () => {
  it('renders nothing for a detected item whose token does not decode', () => {
    render(
      <TokenInspector
        mode="detected"
        item={{ ...ITEM, token: 'not-a-token' }}
        presentation={PRESENTATION}
        tokens={[]}
      />
    )

    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('tab')).toBeNull()
  })

  it('ignores keys other than the arrow keys on the tabs', async () => {
    await renderInspector()

    await userEvent.click(screen.getByRole('tab', { name: 'Decoded' }))
    await userEvent.keyboard('{ArrowDown}')

    expect(screen.getByRole('tab', { name: 'Decoded' }).getAttribute('aria-selected')).toBe('true')
  })

  it('shows an empty signature as (empty)', async () => {
    const unsigned = { ...ITEM, token: `${HEADER}.${base64Url(PAYLOAD)}.` }

    render(<TokenInspector mode="detected" item={unsigned} presentation={PRESENTATION} tokens={[unsigned]} />)
    await userEvent.click(screen.getByRole('button', { name: /^Signature/ }))

    expect(screen.getByText('(empty)')).toBeTruthy()
  })

  it('keeps the manual input when the field is scrolled', () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: TOKEN, decoded: null })} />)

    const field = screen.getByRole('textbox', { name: 'Raw JWT' })

    fireEvent.scroll(field, {
      target: { scrollTop: 12 },
    })

    expect((field as HTMLTextAreaElement).value).toBe(TOKEN)
  })
})

describe('TokenInspector toolbar and tabs', () => {
  it('does not let the arrow keys select Claims while it is disabled', async () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: 'x' })} />)

    await userEvent.click(screen.getByRole('tab', { name: 'Decoded' }))
    await userEvent.keyboard('{ArrowRight}')

    expect(screen.getByRole('tab', { name: 'Decoded' }).getAttribute('aria-selected')).toBe('true')
  })

  it('shows the clipboard countdown in the Raw JWT toolbar, captioned as auto-clear', async () => {
    vi.mocked(useClipboardFeedback).mockReturnValue({
      countdown: {
        remainingMs: 24_000,
        totalMs: 60_000,
      },
      cleared: false,
    })

    try {
      await renderInspector()

      expect(screen.getByText('Auto-clear')).toBeTruthy()
      expect(screen.getByText('24s')).toBeTruthy()
      expect(
        screen.getByRole('img', { name: 'Time left before the copied token is cleared from the clipboard: 24s left' })
      ).toBeTruthy()
    } finally {
      vi.mocked(useClipboardFeedback).mockReturnValue(IDLE)
    }
  })
})

describe(hasJwtShape, () => {
  it('accepts three base64url segments, with an empty signature', () => {
    expect(hasJwtShape('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.')).toBe(true)
    expect(hasJwtShape('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln')).toBe(true)
  })

  it('ignores surrounding whitespace, which is trimmed before decoding', () => {
    expect(hasJwtShape('  a.b.c\n')).toBe(true)
  })

  it.each(['', '   ', 'plain text', 'a.b', 'a.b.c.d', 'a..c', '.b.c', 'a.b.c d', '<b>a</b>.b.c', 'a.b.c='])(
    'rejects %j, so it is shown as plain text',
    (text) => {
      expect(hasJwtShape(text)).toBe(false)
    }
  )
})

describe('clipboard feedback stays with its token', () => {
  it('does not show Copied in Manual decoder after copying the detected token', async () => {
    const { rerender } = render(
      <TokenInspector mode="detected" item={ITEM} presentation={PRESENTATION} tokens={[ITEM]} />
    )

    await expand('Raw JWT')
    await userEvent.click(screen.getByRole('button', { name: 'Copy token' }))
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()

    rerender(<TokenInspector mode="manual" manual={manualProps({ input: TOKEN, decoded: TOKEN })} />)

    expect(screen.queryByRole('button', { name: 'Copied' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy token' })).toBeTruthy()
  })
})

describe('clipboard feedback in Manual decoder', () => {
  it('does not show Copied for a different token pasted right after a copy', async () => {
    const OTHER = [HEADER, base64Url({ sub: 'someone-else' }), 'c2ln'].join('.')
    const { rerender } = render(<TokenInspector mode="manual" manual={manualProps({ input: TOKEN, decoded: TOKEN })} />)

    await userEvent.click(screen.getByRole('button', { name: 'Copy token' }))
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy()

    rerender(<TokenInspector mode="manual" manual={manualProps({ input: OTHER, decoded: OTHER })} />)

    expect(screen.queryByRole('button', { name: 'Copied' })).toBeNull()
  })
})

describe('Raw JWT toolbar', () => {
  it('makes Copy token primary in detected mode, where there is no Decode', async () => {
    await renderInspector()

    expect(screen.getByRole('button', { name: 'Copy token' }).className).toContain('primary')
  })

  it('keeps Decode primary and Copy token secondary in Manual decoder, all in the compact size', () => {
    render(<TokenInspector mode="manual" manual={manualProps({ input: TOKEN, decoded: TOKEN })} />)

    expect(screen.getByRole('button', { name: 'Decode' }).className).toContain('primary')
    expect(screen.getByRole('button', { name: 'Copy token' }).className).not.toContain('primary')
    for (const name of ['Clear', 'Decode', 'Copy token']) {
      expect(screen.getByRole('button', { name }).className).toContain('compact')
    }
  })

  it('has a clipboard group only when there is something to show in it, so the divider needs two', () => {
    const { rerender } = render(<TokenInspector mode="manual" manual={manualProps({ input: 'x' })} />)

    expect(screen.getByRole('group', { name: 'Editing actions' })).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Clipboard actions' })).toBeNull()

    rerender(<TokenInspector mode="manual" manual={manualProps({ input: TOKEN, decoded: TOKEN })} />)

    expect(screen.getByRole('group', { name: 'Editing actions' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Clipboard actions' })).toBeTruthy()
  })
})

describe('Clipboard cleared confirmation in the toolbar', () => {
  it('replaces the countdown group with the confirmation, and keeps Copy token in place', async () => {
    vi.mocked(useClipboardFeedback).mockReturnValue({ countdown: null, cleared: true })

    try {
      await renderInspector()

      expect(screen.getByText('Clipboard cleared')).toBeTruthy()
      expect(screen.queryByText('Auto-clear')).toBeNull()
      expect(screen.getByRole('button', { name: 'Copy token' })).toBeTruthy()
    } finally {
      vi.mocked(useClipboardFeedback).mockReturnValue(IDLE)
    }
  })
})
