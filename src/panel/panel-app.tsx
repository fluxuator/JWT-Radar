import { useEffect, useRef, useState } from 'react'

import { ParsedJwt, parseJwt } from '../lib/jwt'
import { TabTokensResponse, TokenListItem } from '../lib/messages'
import { getPrefs } from '../lib/prefs'
import { presentToken, TokenPresentation } from '../lib/token-presentation'
import { describeExpiry } from '../lib/token-view'
import { ExpiryChip, InfoChip } from '../ui/chip'
import { EmptyState } from '../ui/empty-state'
import { Footer } from '../ui/footer'
import { Icon } from '../ui/icon'
import { JsonTree } from '../ui/json-tree'
import { applyTheme, followThemePreference, mirrorSystemTheme } from '../ui/theme'

import { nowMs, TokenInspector } from './inspector'

const POLL_INTERVAL_MS = 2000
const tabId = chrome.devtools.inspectedWindow.tabId

const EMPTY: TabTokensResponse = { authorized: false, paused: false, origin: null, needsReload: false, tokens: [] }

function matches(item: TokenListItem, query: string): boolean {
  if (query === '') {
    return true
  }

  const parsed = parseJwt(item.token)
  const haystack = `${JSON.stringify(parsed?.header ?? {})} ${JSON.stringify(parsed?.payload ?? {})} ${item.sources.join(' ')}`

  return haystack.toLowerCase().includes(query)
}

export function PanelApp({ version }: { version: string }) {
  const [data, setData] = useState<TabTokensResponse>(EMPTY)
  const [selected, setSelected] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [names, setNames] = useState<Map<string, TokenPresentation>>(() => new Map())
  const snapshotRef = useRef('')

  // Polls the background. The list is replaced only when the answer changes, so the detail view keeps its state.
  const load = async (): Promise<void> => {
    const next: TabTokensResponse = await chrome.runtime.sendMessage({ type: 'list-tokens', tabId })
    const serialized = JSON.stringify(next)

    if (serialized !== snapshotRef.current) {
      snapshotRef.current = serialized
      setData(next)
      setSelected((current) =>
        next.tokens.some((item) => item.token === current) ? current : (next.tokens[0]?.token ?? null)
      )
    }
  }

  useEffect(() => {
    mirrorSystemTheme()
    followThemePreference()
    void getPrefs().then((prefs) => applyTheme(prefs.theme))
    void load()

    const timer = setInterval(() => void load(), POLL_INTERVAL_MS)

    return () => clearInterval(timer)
    // load only reads refs and setters, so it does not need to be a dependency.
  }, [])

  // Names come from the same code as the popup, so a token has one name on every surface.
  useEffect(() => {
    let current = true

    void Promise.all(data.tokens.map(async (token) => [token.token, await presentToken(token)] as const)).then(
      (entries) => {
        if (current) {
          setNames(new Map(entries))
        }
      }
    )

    return () => {
      current = false
    }
  }, [data.tokens])

  const item = data.tokens.find((candidate) => candidate.token === selected)
  const presentation = item ? names.get(item.token) : undefined

  return (
    <div className="panel-shell">
      <div className="panel-layout">
        <aside className="sidebar" aria-label="Detected tokens">
          <div className="sidebar-search">
            <div className="search-field">
              <Icon name="search" className="search-icon" />
              <input
                id="search"
                type="search"
                placeholder="Filter tokens"
                aria-label="Filter tokens"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value.trim().toLowerCase())}
              />
            </div>
            <button
              id="refresh"
              type="button"
              className="icon-button"
              aria-label="Refresh tokens"
              title="Refresh tokens"
              onClick={() => void load()}
            >
              <Icon name="refresh" className="button-icon" />
            </button>
          </div>
          <h2 className="sidebar-heading">{`Detected tokens (${data.tokens.length})`}</h2>
          <ul id="list" className="panel-token-list">
            {data.tokens.map((token) =>
              matches(token, query) && names.has(token.token) ? (
                <TokenListRow
                  key={token.token}
                  item={token}
                  presentation={names.get(token.token) as TokenPresentation}
                  selected={token.token === selected}
                  onSelect={() => setSelected(token.token)}
                />
              ) : null
            )}
          </ul>
          <Decoder />
        </aside>
        <main id="detail" className="detail">
          {item && presentation ? (
            <TokenInspector item={item} presentation={presentation} tokens={data.tokens} />
          ) : (
            <PanelEmpty data={data} />
          )}
        </main>
      </div>
      <Footer version={version} />
    </div>
  )
}

function TokenListRow({
  item,
  presentation,
  selected,
  onSelect,
}: {
  item: TokenListItem
  presentation: TokenPresentation
  selected: boolean
  onSelect: () => void
}) {
  const expiry = describeExpiry(item.token, nowMs())

  return (
    <li>
      <button type="button" className="panel-token" aria-current={selected ? 'true' : undefined} onClick={onSelect}>
        <span className="panel-token-name" title={presentation.title}>
          {presentation.title}
        </span>
        <span className="panel-token-source" title={presentation.secondary}>
          {presentation.secondary}
        </span>
        <span className="status-row">
          <ExpiryChip view={expiry} />
        </span>
      </button>
    </li>
  )
}

/** Same wording as the popup, so the same situation reads the same on both surfaces. */
function PanelEmpty({ data }: { data: TabTokensResponse }) {
  if (!data.authorized) {
    return (
      <EmptyState
        icon="shieldOff"
        title="Monitoring disabled"
        description="Allow this website in the JWT Radar popup to detect JWTs."
      />
    )
  }
  if (data.paused) {
    return (
      <EmptyState
        icon="pauseCircle"
        tone="paused"
        title="Monitoring paused"
        description="Resume monitoring in the JWT Radar popup to detect new tokens on this website."
      />
    )
  }

  return (
    <EmptyState
      icon="activity"
      tone="active"
      title="Waiting for JWT tokens"
      description="Sign in or interact with this website to detect JWT tokens."
    />
  )
}

/** Manual decoder: paste a token, press Decode. Nothing is sent anywhere. Collapsed by default. */
function Decoder() {
  const [input, setInput] = useState('')
  const [result, setResult] = useState<{ token: string; parsed: ParsedJwt | null } | null>(null)

  const decode = (): void => {
    const token = input.trim()

    setResult({ token, parsed: parseJwt(token) })
  }

  return (
    <details className="decoder">
      <summary>
        <Icon name="chevronRight" className="decoder-chevron" />
        <span>Manual decoder</span>
      </summary>
      <div className="stack">
        <textarea
          id="decoder-input"
          spellCheck={false}
          placeholder="Paste a JWT"
          value={input}
          onChange={(event) => setInput(event.currentTarget.value)}
        />
        <button id="decode" className="button" type="button" onClick={decode}>
          Decode
        </button>
        <div id="decoder-out">{result && <DecoderOutput result={result} />}</div>
      </div>
    </details>
  )
}

function DecoderOutput({ result }: { result: { token: string; parsed: ParsedJwt | null } }) {
  if (result.parsed === null) {
    return (
      <div className="stack">
        <div className="status-row">
          <InfoChip text="Decoding failed" tone="error" />
        </div>
        <p className="muted">Not a JWT: expected three base64url segments and a header with alg.</p>
      </div>
    )
  }

  const expiry = describeExpiry(result.token, nowMs())

  return (
    <>
      <div className="status-row">
        <ExpiryChip view={expiry} />
        <InfoChip text="Decoded successfully" tone="success" />
        <InfoChip text="Signature not verified" tone="warning" />
      </div>
      <JsonTree value={result.parsed.header} label="header" />
      <JsonTree value={result.parsed.payload} label="payload" />
    </>
  )
}
