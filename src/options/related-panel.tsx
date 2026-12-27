import { HelpIcon, HelpPopover } from '@fluxuator/plugwright/ui'
import { useState } from 'preact/hooks'

import { newRelatedOrigins, originPattern, relatedInputError } from '../lib/origin'
import { getPrefs, Prefs, setPrefs } from '../lib/prefs'
import {
  rangeEntry,
  rangeOrigins,
  RelatedOriginMap,
  RelatedRange,
  RelatedRangeMap,
  releasableOrigins,
  siteRelatedOrigins,
} from '../lib/related'

import addSiteStyles from './add-site.module.scss'
import styles from './related-panel.module.scss'

interface RelatedPanelProps {
  site: string
  prefs: Prefs
  grants: string[]
  reload: () => Promise<void>
}

/**
 * Related hosts are APIs or auth servers a site calls. Each one is an exact origin, never a wildcard. The panel is
 * nested under its website (indented, with a thin line at its left) and is opened and closed by the chevron above it.
 */
export function RelatedPanel({ site, prefs, grants, reload }: RelatedPanelProps) {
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

        await setPrefs({
          relatedRanges: {
            ...current.relatedRanges,
            [site]: [...list, entry],
          },
        })
      } else {
        const list = current.relatedOrigins[site] ?? []

        await setPrefs({
          relatedOrigins: {
            ...current.relatedOrigins,
            [site]: [...new Set([...list, ...fresh])],
          },
        })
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
    <div className={styles['related-panel']}>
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
                    origins: {
                      ...maps.origins,
                      [site]: (maps.origins[site] ?? []).filter((item) => item !== host),
                    },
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
      <div className={addSiteStyles['add-row']}>
        <input
          type="text"
          placeholder="api.example.com"
          aria-label={`Related host for ${site}`}
          autoComplete="off"
          spellcheck={false} // Lowercase on purpose: Preact ignores `spellCheck`, and the field would stay spellchecked.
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
      {duplicate && <p className={`muted-text ${addSiteStyles['scope']}`}>This host is already allowed.</p>}
    </div>
  )
}

interface RelatedHelpProps {
  id: string
}

/** The help popover that explains related hosts, next to the count. Inline size: it sits after the label. */
export function RelatedHelp({ id }: RelatedHelpProps) {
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
