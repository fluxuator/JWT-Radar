import { useEffect, useMemo, useRef, useState } from 'preact/hooks'

import {
  coveringGrant,
  includedGrants,
  isPausedFor,
  isSamePattern,
  isWithinPattern,
  parseSitePattern,
  parseSitePatterns,
  withoutPath,
} from '../lib/match-pattern'
import { newRelatedOrigins, originPattern, relatedInputError } from '../lib/origin'
import { MAX_PORT_RANGE, parsePortRange } from '../lib/port-range'
import { getPrefs, Prefs, setPrefs } from '../lib/prefs'
import {
  allRelatedOrigins,
  rangeEntry,
  rangeOrigins,
  RelatedOriginMap,
  RelatedRange,
  RelatedRangeMap,
  releasableOrigins,
  siteRelatedOrigins,
} from '../lib/related'
import { sitePatternFromHash } from '../lib/related-link'
import { SITE_ADDED_HASH } from '../lib/site-added'
import { CountBadge } from '../ui/count-badge'
import { SuccessStatus } from '../ui/feedback-status'
import { HelpIcon } from '../ui/help-icon'
import { HelpPopover } from '../ui/help-popover'
import { Icon } from '../ui/icon'
import { syncScrollEdges } from '../ui/scroll-edges'

import { Toggle } from './controls'

const DOCS_URL = 'https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns'

interface WebsitesCardProps {
  prefs: Prefs
  grants: string[]
  reload: () => Promise<void>
}

export function WebsitesCard({ prefs, grants, reload }: WebsitesCardProps) {
  // Related hosts are granted too, so they are listed under their site, not as separate sites.
  const related = new Set([...allRelatedOrigins(prefs.relatedOrigins, prefs.relatedRanges)].map(originPattern))
  const sites = grants.filter((grant) => !related.has(grant))
  // The popup can open one site's Related hosts panel (see lib/related-link.ts). Read once, then removed from the URL.
  const [openSite] = useState(() => sitePatternFromHash(window.location.hash))

  useEffect(() => {
    if (openSite !== null) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [openSite])

  return (
    <section className="card">
      <div className="card-title">
        <Icon name="globe" className="card-icon card-icon-active" />
        <span>Allowed websites</span>
        <CountBadge count={sites.length} />
        <HelpControl />
      </div>
      <SiteList sites={sites} grants={grants} prefs={prefs} reload={reload} openSite={openSite} />
      <AddSite grants={grants} reload={reload} />
    </section>
  )
}

/** The list scrolls inside its frame (four rows), so a long list never stretches the page. */
function SiteList({
  sites,
  grants,
  prefs,
  reload,
  openSite,
}: {
  sites: string[]
  grants: string[]
  prefs: Prefs
  reload: () => Promise<void>
  openSite: string | null
}) {
  const listRef = useRef<HTMLDivElement>(null)
  // The popup names the tab's exact origin. A wildcard or scheme-wildcard grant can cover it, so open that one.
  const openTarget = openSite === null ? null : sites.includes(openSite) ? openSite : coveringGrant(openSite, sites)

  useEffect(() => {
    if (listRef.current) {
      syncScrollEdges(listRef.current)
    }
  })

  return (
    <div className="scroll-frame">
      <div
        ref={listRef}
        className="scroll-list"
        onScroll={() => {
          if (listRef.current) {
            syncScrollEdges(listRef.current)
          }
        }}
      >
        {sites.length === 0 ? (
          <p className="muted-text">No websites allowed yet. Enable JWT Radar on a site, or add one below.</p>
        ) : (
          sites.map((site) => (
            <SiteItem
              key={site}
              site={site}
              grants={grants}
              prefs={prefs}
              reload={reload}
              openRelated={site === openTarget}
            />
          ))
        )}
      </div>
    </div>
  )
}

function SiteItem({
  site,
  grants,
  prefs,
  reload,
  openRelated,
}: {
  site: string
  grants: string[]
  prefs: Prefs
  reload: () => Promise<void>
  openRelated: boolean
}) {
  const [open, setOpen] = useState(openRelated)
  const paused = isPausedFor(prefs.pausedOrigins, site)
  const related = siteRelatedOrigins(site, prefs.relatedOrigins, prefs.relatedRanges)

  const setMonitoring = async (on: boolean): Promise<void> => {
    // Resuming removes pauses inside this grant. A pause from a broader grant still applies.
    const current = await getPrefs()
    const kept = current.pausedOrigins.filter((entry) => !isWithinPattern(entry, site))

    await setPrefs({ pausedOrigins: on ? kept : [...kept, site] })
  }

  const remove = (): void => {
    // Overlapping grants: removing this entry keeps access that another grant still gives.
    const others = grants.filter((grant) => grant !== site && isWithinPattern(site, grant))
    const note = others.length > 0 ? ` Access stays through ${others[0]}.` : ''

    if (window.confirm(`Remove ${site} and its related hosts?${note}`)) {
      void (async () => {
        const current = await getPrefs()
        const before = { origins: current.relatedOrigins, ranges: current.relatedRanges }
        const after = {
          origins: withoutKey(current.relatedOrigins, site),
          ranges: withoutKey(current.relatedRanges, site),
        }
        const released = releasableOrigins(
          related,
          before,
          after,
          grants.filter((grant) => grant !== site)
        )

        await chrome.permissions.remove({ origins: [site, ...released.map(originPattern)] })
        await reload()
      })()
    }
  }

  return (
    <div className="site-entry">
      <div className="site-item">
        <div className="site-info">
          <div className="site-pattern">{site}</div>
          <div className="site-state">
            <span className={paused ? 'state-dot paused' : 'state-dot on'} />
            <span>{paused ? 'Scanning off' : 'Scanning on'}</span>
          </div>
          <div className="related-heading">
            <button type="button" className="disclosure" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name={open ? 'chevronDown' : 'chevronRight'} className="disclosure-icon" />
              <span>Related hosts</span>
              <CountBadge count={related.length} />
            </button>
            <RelatedHelp id={`related-help-${slug(site)}`} />
          </div>
        </div>
        <Toggle label={`Scan ${site}`} checked={!paused} onChange={(on) => void setMonitoring(on)} />
        <button
          type="button"
          className="icon-button remove-site"
          aria-label="Remove website"
          title="Remove website"
          onClick={remove}
        >
          <Icon name="trash2" className="remove-icon" />
        </button>
      </div>
      {open && <RelatedPanel site={site} prefs={prefs} grants={grants} reload={reload} />}
    </div>
  )
}

/**
 * Related hosts are APIs or auth servers a site calls. Each one is an exact origin, never a wildcard. The panel is
 * nested under its website (indented, with a thin line at its left) and is opened and closed by the chevron above it.
 */
export function RelatedPanel({
  site,
  prefs,
  grants,
  reload,
}: {
  site: string
  prefs: Prefs
  grants: string[]
  reload: () => Promise<void>
}) {
  const [value, setValue] = useState('')
  const related = siteRelatedOrigins(site, prefs.relatedOrigins, prefs.relatedRanges)
  const singles = prefs.relatedOrigins[site] ?? []
  const ranges = prefs.relatedRanges[site] ?? []
  // The site itself and the origins already reachable through this site cannot be added again.
  const fresh = newRelatedOrigins(value, site, related)
  const error = relatedInputError(value)
  const duplicate = error === null && value.trim() !== '' && fresh.length === 0
  const canAdd = fresh.length > 0

  const add = (): void => {
    if (!canAdd) {
      return
    }
    // One request for the whole range: Chrome shows one prompt for every new origin. Exact origins only.
    void chrome.permissions.request({ origins: fresh.map(originPattern) }).then(async (ok) => {
      if (!ok) {
        return
      }

      const current = await getPrefs()
      const entry = rangeEntry(value)

      if (entry) {
        const list = current.relatedRanges[site] ?? []

        await setPrefs({ relatedRanges: { ...current.relatedRanges, [site]: [...list, entry] } })
      } else {
        const list = current.relatedOrigins[site] ?? []

        await setPrefs({ relatedOrigins: { ...current.relatedOrigins, [site]: [...new Set([...list, ...fresh])] } })
      }
      // Cleared only once the entry is saved. A refused request keeps the typed text so it can be fixed.
      setValue('')
    })
  }

  /** Saves the edited lists first, then releases only the Chrome grants that no other entry still needs. */
  const release = async (
    removed: string[],
    edit: (maps: { origins: RelatedOriginMap; ranges: RelatedRangeMap }) => {
      origins: RelatedOriginMap
      ranges: RelatedRangeMap
    }
  ): Promise<void> => {
    const current = await getPrefs()
    const before = { origins: current.relatedOrigins, ranges: current.relatedRanges }
    const after = edit(before)

    await setPrefs({ relatedOrigins: after.origins, relatedRanges: after.ranges })

    const released = releasableOrigins(
      removed,
      before,
      after,
      grants.filter((grant) => grant !== site)
    )

    if (released.length > 0) {
      await chrome.permissions.remove({ origins: released.map(originPattern) })
    }
    await reload()
  }

  return (
    <div className="related-panel">
      <p className="hint">
        Related hosts are other servers that this website calls, such as an API on another host or port. JWT Radar reads
        their requests only after you allow them here.
      </p>
      {singles.length + ranges.length > 0 && (
        <ul>
          {singles.map((host) => (
            <li key={host}>
              <span>{host}</span>
              <button
                type="button"
                className="button"
                onClick={() =>
                  void release([host], (maps) => ({
                    origins: { ...maps.origins, [site]: (maps.origins[site] ?? []).filter((item) => item !== host) },
                    ranges: maps.ranges,
                  }))
                }
              >
                Remove
              </button>
            </li>
          ))}
          {ranges.map((range) => (
            <li key={rangeKey(range)}>
              <span>{`${range.origin}:${range.start}-${range.end}`}</span>
              <span className="muted-text">{`${range.end - range.start + 1} ports`}</span>
              <button
                type="button"
                className="button"
                onClick={() =>
                  void release(rangeOrigins(range), (maps) => ({
                    origins: maps.origins,
                    ranges: {
                      ...maps.ranges,
                      [site]: (maps.ranges[site] ?? []).filter((item) => rangeKey(item) !== rangeKey(range)),
                    },
                  }))
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="add-row">
        <input
          type="text"
          placeholder="api.example.com"
          aria-label={`Related host for ${site}`}
          autoComplete="off"
          spellcheck={false}
          value={value}
          onInput={(event) => setValue(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && canAdd) {
              event.preventDefault()
              add()
            }
          }}
        />
        <button type="button" className="button primary" disabled={!canAdd} onClick={add}>
          + Add related host
        </button>
      </div>
      {/* Same place and style as the Add field's error: a refused entry says why, instead of doing nothing. */}
      <p className="field-error" role="alert">
        {error ?? ''}
      </p>
      {duplicate && <p className="muted-text scope">This host is already allowed.</p>}
    </div>
  )
}

/** The help popover that explains related hosts, next to the count. Inline size: it sits after the label. */
function RelatedHelp({ id }: { id: string }) {
  return (
    <HelpPopover
      id={id}
      dialogLabel="Related hosts"
      heading="Related hosts"
      triggerClassName="help-trigger"
      triggerLabel="About related hosts"
      triggerContent={<HelpIcon size="inline" />}
    >
      <p>
        Allow more servers that this website sends requests to, such as APIs on another domain or port. JWT Radar reads
        requests only to servers you allow here.
      </p>
    </HelpPopover>
  )
}

const rangeKey = (range: RelatedRange): string => `${range.origin}:${range.start}-${range.end}`
const slug = (value: string): string => value.replace(/[^a-z0-9]+/gi, '-')
const withoutKey = <T,>(map: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(map).filter(([name]) => name !== key))

/** Question icon next to the Allowed websites heading. Section size. Explains the patterns the field accepts. */
function HelpControl() {
  return (
    <HelpPopover
      id="pattern-help"
      dialogLabel="Allowed websites"
      heading="Allowed websites"
      triggerClassName="help-trigger"
      triggerLabel="About allowed websites"
      triggerContent={<HelpIcon size="section" />}
    >
      <p>
        Add the websites where JWT Radar can detect tokens. You can use Chrome match patterns, including wildcard
        subdomains. JWT Radar scans only the websites you allow.
      </p>
      <ul className="help-examples">
        <Example pattern="https://example.com/*" meaning="HTTPS only" />
        <Example pattern="*://example.com/*" meaning="HTTP and HTTPS" />
        <Example pattern="https://*.example.com/*" meaning="The domain and its subdomains" />
        <Example pattern="http://localhost:3000/*" meaning="One local port, such as a dev server" />
      </ul>
      <p>
        Partial hostname wildcards such as *example.com and regular expressions are not supported. A wildcard must be
        the whole first label.
      </p>
      <p>
        Paths are not part of a permission: it covers every path of the host. Ports are: localhost:3000 and
        localhost:8080 need separate grants, and a port needs http:// or https://.
      </p>
      <p>Ordinary URLs are converted to a pattern, and the result is shown before access is requested.</p>
      <a href={DOCS_URL} target="_blank" rel="noopener noreferrer">
        Chrome match pattern reference
      </a>
    </HelpPopover>
  )
}

/** Explains the port range shortcut in the Add field hint. Inline size, placed after the example. */
function PortRangeHelp() {
  return (
    <HelpPopover
      id="port-range-help"
      dialogLabel="Port range shortcut"
      heading="Port range shortcut"
      triggerClassName="help-trigger"
      triggerLabel="About port range shortcut"
      triggerContent={<HelpIcon size="inline" />}
    >
      <p>
        Enter <code>localhost:8000-8005</code> to allow ports 8000 through 8005, inclusive. This is a JWT Radar
        shortcut, not a native Chrome match pattern.
      </p>
      <p>
        Chrome has no port ranges, so each port gets its own grant. A range can have up to {MAX_PORT_RANGE} ports.
        Without a scheme, localhost is HTTP and other hosts are HTTPS.
      </p>
    </HelpPopover>
  )
}

function Example({ pattern, meaning }: { pattern: string; meaning: string }) {
  return (
    <li>
      <code>{pattern}</code>
      <span> - {meaning}</span>
    </li>
  )
}

/**
 * The patterns the Add field would request: every port of a range, minus the ones already allowed or covered by a
 * grant. Empty when the input is invalid or everything is already allowed.
 */
export function freshPatterns(value: string, grants: string[]): string[] {
  const result = parseSitePatterns(value)

  if (!result.ok) {
    return []
  }

  return result.patterns.filter(
    (pattern) => !isSamePattern(pattern, grants) && coveringGrant(pattern, grants) === undefined
  )
}

/**
 * One line for the preview. A port range is described by its host and ends, not by a list of every port: a range of
 * fifty ports would otherwise fill the card. Single sites keep the full pattern.
 */
function requestSummary(value: string, fresh: string[]): string {
  const parsed = parsePortRange(value)

  if (parsed.kind === 'range' && fresh.length > 1) {
    const first = parseSitePattern(`${parsed.range.host}:${parsed.range.start}`)

    if (first.ok) {
      const { scheme, host, wildcard } = first.site

      return `Will request ${scheme}://${wildcard ? '*.' : ''}${host} ports ${parsed.range.start} to ${parsed.range.end} (${fresh.length} ports).`
    }
  }

  return `Will request: ${fresh.join(', ')}`
}

/** Pure validation of the add form. Returns the message, whether the patterns can be requested, and the preview. */
export function evaluatePattern(value: string, grants: string[]): { message: string; valid: boolean; preview: string } {
  if (value.trim() === '') {
    return { message: '', valid: false, preview: '' }
  }

  const result = parseSitePatterns(value)

  if (!result.ok) {
    return { message: result.error, valid: false, preview: '' }
  }

  const fresh = freshPatterns(value, grants)

  if (fresh.length === 0) {
    const [first] = result.patterns
    const message =
      result.patterns.length === 1
        ? isSamePattern(first, grants)
          ? `${first} is already allowed.`
          : `Already allowed through ${coveringGrant(first, grants)}.`
        : 'Every port in this range is already allowed.'

    return { message, valid: false, preview: '' }
  }

  const skipped = result.patterns.length - fresh.length
  const inside = fresh.flatMap((pattern) => includedGrants(pattern, grants))
  const preview = [
    requestSummary(value, fresh),
    ...(skipped > 0 ? [`${skipped} already allowed, not requested again.`] : []),
    ...result.notes,
    ...(inside.length > 0 ? [`Already includes: ${inside.join(', ')}`] : []),
  ].join(' ')

  return { message: '', valid: true, preview }
}

export function AddSite({ grants, reload }: { grants: string[]; reload: () => Promise<void> }) {
  const [value, setValue] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  // After the first site added here the extension restarts and Settings opens again with this hash.
  const [added, setAdded] = useState(() => window.location.hash === SITE_ADDED_HASH)

  useEffect(() => {
    if (window.location.hash === SITE_ADDED_HASH) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])

  const checked = useMemo(() => evaluatePattern(value, grants), [value, grants])

  // A host permission has no path, so a path is cut as soon as the address is pasted or the field is left. It is not
  // cut while the user types, or the next character would land after the replacement.
  const cutPath = (input: string): boolean => {
    const cut = withoutPath(input)

    if (cut === null) {
      return false
    }
    setValue(cut)
    setTouched(true)
    setStatus('JWT Radar removed the path. A permission covers the whole website.')

    return true
  }

  const submit = async (): Promise<void> => {
    const patterns = freshPatterns(value, grants)

    if (patterns.length === 0 || busy) {
      return
    }
    setBusy(true)
    setStatus('')
    setAdded(false)

    let granted = false
    let failure = ''

    try {
      // Called synchronously from the click or Enter key, so Chrome treats it as user-initiated.
      granted = await chrome.permissions.request({ origins: patterns })
    } catch (error) {
      failure = `Chrome did not accept the request: ${error instanceof Error ? error.message : 'unknown error'}.`
    }
    setBusy(false)

    if (granted) {
      setValue('')
      setTouched(false)
      setStatus('')
      setAdded(true)
      await reload()
    } else {
      setStatus(failure || 'Chrome did not grant access. Nothing was added.')
    }
  }

  return (
    <div className="add-block">
      <div className="add-row">
        <input
          type="text"
          placeholder="*://*.example.com/*"
          aria-label="Website or match pattern"
          aria-describedby="add-scope add-error"
          autoComplete="off"
          spellcheck={false}
          value={value}
          onInput={(event) => {
            setValue(event.currentTarget.value)
            setTouched(true)
            setStatus('')
            setAdded(false)
          }}
          onPaste={(event) => {
            if (cutPath((event.clipboardData?.getData('text') ?? '').trim())) {
              event.preventDefault()
            }
          }}
          onBlur={(event) => {
            cutPath(event.currentTarget.value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && checked.valid && !busy) {
              event.preventDefault()
              void submit()
            }
          }}
        />
        <button
          type="button"
          className="button primary"
          disabled={!checked.valid || busy}
          onClick={() => void submit()}
        >
          + Add host
        </button>
      </div>
      {/* Errors show only after the user has typed. */}
      <p className="field-error" id="add-error" role="alert">
        {touched ? checked.message : ''}
      </p>
      <p className="muted-text scope" id="add-scope" aria-live="polite">
        {checked.valid ? checked.preview : ''}
      </p>
      <p className="muted-text scope" aria-live="polite">
        {status}
      </p>
      {/* Always in the page, so the screen reader hears it when it is filled. It takes no room while empty. */}
      <p className="add-notice" role="status">
        {added && <SuccessStatus>Website added. Reload its open tabs to start scanning.</SuccessStatus>}
      </p>
      <p className="hint">You can use Chrome match patterns.</p>
      <p className="hint">JWT Radar scans only the websites you allow.</p>
      <div className="hint range-hint">
        <span>
          Port range shortcut: <code>localhost:8000-8005</code>
        </span>
        <PortRangeHelp />
      </div>
    </div>
  )
}
