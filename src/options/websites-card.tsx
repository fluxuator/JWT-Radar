import { coveringGrant, isPausedFor, isWithinPattern } from '@fluxuator/plugwright/lib'
import { Toggle } from '@fluxuator/plugwright/settings'
import { CountBadge, Icon, syncScrollEdges } from '@fluxuator/plugwright/ui'
import { useEffect, useRef, useState } from 'preact/hooks'

import { originPattern } from '../lib/origin'
import { getPrefs, Prefs, setPrefs } from '../lib/prefs'
import { allRelatedOrigins, releasableOrigins, siteRelatedOrigins } from '../lib/related'
import { sitePatternFromHash } from '../lib/related-link'

import { AddSite } from './add-site'
import { RelatedHelp, RelatedPanel } from './related-panel'
import { AllowedWebsitesHelp } from './site-help'

import styles from './websites-card.module.scss'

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
        <AllowedWebsitesHelp />
      </div>
      <SiteList sites={sites} grants={grants} prefs={prefs} reload={reload} openSite={openSite} />
      <AddSite grants={grants} reload={reload} />
    </section>
  )
}

interface SiteListProps {
  sites: string[]
  grants: string[]
  prefs: Prefs
  reload: () => Promise<void>
  openSite: string | null
}

/** The list scrolls inside its frame (four rows), so a long list never stretches the page. */
function SiteList({ sites, grants, prefs, reload, openSite }: SiteListProps) {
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

interface SiteItemProps {
  site: string
  grants: string[]
  prefs: Prefs
  reload: () => Promise<void>
  openRelated: boolean
}

function SiteItem({ site, grants, prefs, reload, openRelated }: SiteItemProps) {
  const [toggled, setToggled] = useState<boolean | null>(null)
  const open = toggled ?? openRelated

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
    <div className={styles['site-entry']}>
      <div className={styles['site-item']}>
        <div className={styles['site-info']}>
          <div className={styles['site-pattern']}>{site}</div>
          <div className={styles['site-state']}>
            <span className={paused ? `${styles['state-dot']} paused` : `${styles['state-dot']} on`} />
            <span>{paused ? 'Scanning off' : 'Scanning on'}</span>
          </div>
          <div className={styles['related-heading']}>
            <button type="button" className="disclosure" aria-expanded={open} onClick={() => setToggled(!open)}>
              <Icon name={open ? 'chevronDown' : 'chevronRight'} className={styles['disclosure-icon']} />
              <span>Related hosts</span>
              <CountBadge count={related.length} />
            </button>
            <RelatedHelp id={`related-help-${slug(site)}`} />
          </div>
        </div>
        <Toggle label={`Scan ${site}`} checked={!paused} onChange={(on) => void setMonitoring(on)} />
        <button
          type="button"
          className={`${styles['icon-button']} ${styles['remove-site']}`}
          aria-label="Remove website"
          title="Remove website"
          onClick={remove}
        >
          <Icon name="trash2" className={styles['remove-icon']} />
        </button>
      </div>
      {open && <RelatedPanel site={site} prefs={prefs} grants={grants} reload={reload} />}
    </div>
  )
}

const slug = (value: string): string => value.replace(/[^a-z0-9]+/gi, '-')
const withoutKey = <T,>(map: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(map).filter(([name]) => name !== key))
