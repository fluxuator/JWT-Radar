/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the checks read the boxes the browser
   drew, which no Testing Library query exposes. Sections are still opened through roles and clicks. */
import { focusOutlinesWithin, Problem } from '@fluxuator/plugwright/testing'
import { act, fireEvent, render, screen } from '@testing-library/preact'

import { TokenListItem } from '../lib/messages'
import { TokenInspector } from '../panel/inspector'

import '../ui/theme.css'
import '../panel/global.scss'

const base64Url = (value: unknown): string =>
  btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
const TOKEN = [
  base64Url({ alg: 'HS256', typ: 'JWT' }),
  base64Url({
    iss: 'https://demo.example.invalid',
    sub: 'demo-user',
    iat: 1_700_000_000,
    exp: 4_102_444_800,
  }),
  'c2ln',
].join('.')
const WEIRD = [
  base64Url({ alg: 'HS256' }),
  base64Url({
    iat: 1_700_000_000,
    exp: 'x'.repeat(200),
    nbf: { a: 1 },
  }),
  'c2ln',
].join('.')
const ITEM = {
  token: TOKEN,
  sources: ['header'],
  names: [],
  firstSeen: 1,
  lastSeen: 2,
} as unknown as TokenListItem
const PRESENTATION = {
  fingerprint: '0123456789abcdef',
  title: 'Token 01234567',
  secondary: '',
  sources: 'Header',
}

const messages = (problems: Problem[]): string[] =>
  problems.map((problem) => `${problem.element}: ${problem.rule} (${problem.detail})`)

beforeEach(() => {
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

async function renderOpen(width = 640, item = ITEM) {
  const view = render(
    <div style={{ width: `${width}px`, padding: '16px' }}>
      <TokenInspector mode="detected" item={item} presentation={PRESENTATION} tokens={[item]} />
    </div>
  )

  await act(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
  )

  // Open every collapsed section, so its controls can take focus.
  for (const toggle of screen.getAllByRole('button', { expanded: false })) {
    fireEvent.click(toggle)
  }

  return view
}

describe('Token inspector in the DevTools panel', () => {
  it('keeps every focus outline inside its section, on every control of the Decoded view', async () => {
    const { container } = await renderOpen()

    expect(messages(focusOutlinesWithin(container))).toEqual([])
  })

  it('keeps every focus outline whole on the Claims view too', async () => {
    const { container } = await renderOpen()

    fireEvent.click(screen.getByRole('tab', { name: 'Claims' }))

    expect(messages(focusOutlinesWithin(container))).toEqual([])
  })
})

describe('Timestamps and History', () => {
  const boxOf = (container: Element, title: string): DOMRect => {
    const section = [...container.querySelectorAll<HTMLElement>('.inspector-section')].find((node) =>
      node.querySelector('.section-title-text')!.textContent.startsWith(title)
    )

    return (section as HTMLElement).getBoundingClientRect()
  }

  it('sit side by side in two halves of one row when the panel is wide', async () => {
    const { container } = await renderOpen(1000)
    const timestamps = boxOf(container, 'Timestamps')
    const history = boxOf(container, 'History')

    expect(Math.abs(timestamps.top - history.top)).toBeLessThan(1)
    expect(history.left).toBeGreaterThanOrEqual(timestamps.right)
    expect(Math.abs(timestamps.width - history.width)).toBeLessThan(1)
  })

  it('keep their content inside their own box, with nothing cut at the side', async () => {
    const { container } = await renderOpen(1000)

    for (const body of container.querySelectorAll<HTMLElement>('.inspector-pair .section-body')) {
      expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth)
    }
  })

  it('stack under each other when the panel is narrow', async () => {
    const { container } = await renderOpen(420)
    const timestamps = boxOf(container, 'Timestamps')
    const history = boxOf(container, 'History')

    expect(history.top).toBeGreaterThanOrEqual(timestamps.bottom)
    expect(Math.abs(timestamps.left - history.left)).toBeLessThan(1)
  })

  it('keep their content inside the section at the narrowest panel, also with a long odd raw value', async () => {
    for (const width of [320, 420]) {
      const { container, unmount } = await renderOpen(width, { ...ITEM, token: WEIRD })

      for (const body of container.querySelectorAll<HTMLElement>('.inspector-pair .section-body')) {
        // Either every row fits, or the body scrolls sideways. Content is never cut without a way to reach it.
        expect(body.scrollWidth <= body.clientWidth || getComputedStyle(body).overflowX === 'auto').toBe(true)
      }
      unmount()
    }
  })
})
