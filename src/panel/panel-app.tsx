import { applyTheme, followThemePreference, mirrorSystemTheme, trackInputModality } from '@fluxuator/plugwright/lib'
import { Icon, RemoveButton } from '@fluxuator/plugwright/ui'
import { useCallback, useEffect, useRef, useState } from 'preact/hooks'

import { parseJwt } from '../lib/jwt'
import { TabTokensResponse, TokenListItem } from '../lib/messages'
import { getPrefs } from '../lib/prefs'
import { presentToken, TokenPresentation } from '../lib/token-presentation'
import { describeExpiry } from '../lib/token-view'
import { ExpiryChip } from '../ui/chip'
import { Footer } from '../ui/footer'

import { nowMs, TokenInspector } from './inspector'
import { ManualDecoder } from './inspector-types'
import { PanelEmpty } from './panel-empty'

import styles from './panel-app.module.scss'

const POLL_INTERVAL_MS = 2000
const EMPTY: TabTokensResponse = {
  authorized: false,
  paused: false,
  origin: null,
  unsupported: false,
  needsReload: false,
  cleared: false,
  tokens: [],
}

function matches(item: TokenListItem, presentation: TokenPresentation, query: string): boolean {
  if (query === '') {
    return true
  }

  const parsed = parseJwt(item.token)
  // What the row shows (name, short hash, sources) is searchable, next to the claims and raw source ids.
  const shown = `${presentation.title} ${presentation.secondary} ${item.names.join(' ')}`
  const haystack = `${shown} ${JSON.stringify(parsed?.header ?? {})} ${JSON.stringify(parsed?.payload ?? {})} ${item.sources.join(' ')}`

  return haystack.toLowerCase().includes(query)
}

/** The manual decoder's input and result. Kept in memory for this panel only, never stored or sent. */
interface ManualState {
  input: string
  decoded: string | null
  failed: boolean
  /** Identity of the Copy token made in this workflow, or null. Input changes, Clear and leaving the view drop it. */
  copyId: string | null
}

const NO_MANUAL: ManualState = {
  input: '',
  decoded: null,
  failed: false,
  copyId: null,
}

interface PanelAppProps {
  version: string
  tabId: number
}

/** The DevTools panel for one inspected tab. */
export function PanelApp({ version, tabId }: PanelAppProps) {
  const [data, setData] = useState<TabTokensResponse>(EMPTY)
  const [selected, setSelected] = useState<string | null>(null)
  const [view, setView] = useState<'detected' | 'manual'>('detected')
  const [manual, setManual] = useState<ManualState>(NO_MANUAL)
  const [query, setQuery] = useState('')
  const [names, setNames] = useState<Map<string, TokenPresentation>>(() => new Map())
  const snapshotRef = useRef('')

  // Polls the background. The list is replaced only when the answer changes, so the detail view keeps its state.
  const load = useCallback(async (): Promise<void> => {
    const next: TabTokensResponse = await chrome.runtime.sendMessage({ type: 'list-tokens', tabId })
    const serialized = JSON.stringify(next)

    if (serialized !== snapshotRef.current) {
      snapshotRef.current = serialized
      setData(next)
      setSelected((current) =>
        next.tokens.some((item) => item.token === current) ? current : (next.tokens[0]?.token ?? null)
      )
    }
  }, [tabId])

  // Removing the selected token makes load() pick the next one, or none when the list is empty.
  const removeToken = useCallback(
    async (token: string): Promise<void> => {
      await chrome.runtime.sendMessage({
        type: 'remove-token',
        tabId,
        token,
      })
      await load()
    },
    [tabId, load]
  )

  useEffect(() => {
    mirrorSystemTheme()
    trackInputModality()
    followThemePreference()
    void getPrefs().then((prefs) => applyTheme(prefs.theme))
    void load()

    const timer = setInterval(() => void load(), POLL_INTERVAL_MS)

    return () => clearInterval(timer)
  }, [load])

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

  // Manual input is the only state that changes here: a new input drops the old result, Decode checks the input.
  const manualDecoder: ManualDecoder = {
    input: manual.input,
    decoded: manual.decoded,
    failed: manual.failed,
    copyId: manual.copyId,
    onInput: (value) =>
      setManual({
        input: value,
        decoded: null,
        failed: false,
        copyId: null,
      }),
    onDecode: () => {
      const token = manual.input.trim()
      const valid = parseJwt(token) !== null

      // Decoding does not touch the copy identity: only an explicit copy or a new input changes it.
      setManual({
        ...manual,
        decoded: valid ? token : null,
        failed: !valid,
      })
    },
    onClear: () => setManual(NO_MANUAL),
    onCopied: (copyId) => setManual((current) => ({ ...current, copyId })),
  }

  // Leaving Manual decoder ends its feedback: coming back shows no countdown or confirmation from the last visit.
  const showDetected = (token: string): void => {
    setView('detected')
    setSelected(token)
    setManual((current) => (current.copyId === null ? current : { ...current, copyId: null }))
  }

  return (
    <div className={styles['panel-shell']}>
      <div className={styles['panel-layout']}>
        <aside className={styles['sidebar']} aria-label="Detected tokens">
          {!data.unsupported && (
            <div className={styles['sidebar-search']}>
              <div className={styles['search-field']}>
                <Icon name="search" className={styles['search-icon']} />
                <input
                  id="search"
                  type="search"
                  placeholder="Filter tokens"
                  aria-label="Filter tokens"
                  value={query}
                  onInput={(event) => setQuery(event.currentTarget.value)}
                />
              </div>
              <button
                id="refresh"
                type="button"
                className={styles['icon-button']}
                aria-label="Refresh tokens"
                title="Refresh tokens"
                onClick={() => void load()}
              >
                <Icon name="refresh" className="button-icon" />
              </button>
            </div>
          )}
          <h2 className={styles['sidebar-heading']}>{`Detected tokens (${data.tokens.length})`}</h2>
          <ul id="list" className={styles['panel-token-list']}>
            {data.tokens.map((token) =>
              names.has(token.token) &&
              matches(token, names.get(token.token) as TokenPresentation, query.trim().toLowerCase()) ? (
                <TokenListRow
                  key={token.token}
                  item={token}
                  presentation={names.get(token.token) as TokenPresentation}
                  selected={view === 'detected' && token.token === selected}
                  onSelect={() => showDetected(token.token)}
                  onRemove={() => void removeToken(token.token)}
                />
              ) : null
            )}
          </ul>
          <button
            type="button"
            className={`${styles['panel-token']} ${styles['manual-nav']}`}
            aria-current={view === 'manual' ? 'true' : undefined}
            onClick={() => setView('manual')}
          >
            <Icon name="code" className={styles['nav-icon']} />
            <span className={styles['nav-body']}>
              <span className={styles['panel-token-name']}>Manual decoder</span>
            </span>
          </button>
        </aside>
        <main id="detail" className={styles['detail']}>
          {view === 'manual' ? (
            <TokenInspector mode="manual" manual={manualDecoder} />
          ) : item && presentation ? (
            <TokenInspector
              mode="detected"
              item={item}
              presentation={presentation}
              tokens={data.tokens}
              presentations={names}
            />
          ) : (
            <div className={styles['detail-empty']}>
              <PanelEmpty
                data={data}
                onOpenManual={() => setView('manual')}
                onReload={() => void chrome.tabs.reload(tabId)}
              />
            </div>
          )}
        </main>
      </div>
      <Footer version={version} />
    </div>
  )
}

interface TokenListRowProps {
  item: TokenListItem
  presentation: TokenPresentation
  selected: boolean
  onSelect: () => void
  onRemove: () => void
}

function TokenListRow({ item, presentation, selected, onSelect, onRemove }: TokenListRowProps) {
  const expiry = describeExpiry(item.token, nowMs())

  return (
    <li className={styles['panel-token-item']}>
      <button
        type="button"
        className={styles['panel-token']}
        aria-current={selected ? 'true' : undefined}
        onClick={onSelect}
      >
        <Icon name="keyRound" className={styles['nav-icon']} />
        <span className={styles['nav-body']}>
          <span className={styles['panel-token-name']} title={presentation.title}>
            {presentation.title}
          </span>
          <span className={styles['panel-token-source']} title={presentation.secondary}>
            {presentation.secondary}
          </span>
          <span className={styles['status-row']}>
            <ExpiryChip view={expiry} />
          </span>
        </span>
      </button>
      <RemoveButton className={styles['token-remove']} label="Remove token" onRemove={onRemove} />
    </li>
  )
}
