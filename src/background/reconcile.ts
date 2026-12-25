import { isWithinPattern } from '@fluxuator/plugwright/lib'

import { originOf, originPattern } from '../lib/origin'
import { diffContentScripts, scriptIdFor } from '../lib/permission-sync'
import { getPrefs, Prefs, setPrefs } from '../lib/prefs'
import { rangeOrigins, RelatedRangeMap } from '../lib/related'

import { clearAllowedCache, grantedPatterns, isAllowedOrigin } from './access'
import { clearTabRuntime, renderTab } from './icon'
import { getTab, markNeedsReload, removeTab, serialize } from './session'

/**
 * Brings content scripts, stored preferences and open tabs in line with Chrome's grants. Grants are match patterns
 * (for example https://*.example.com/*), so there is one script per grant. `changedPatterns` are the grants just
 * added or removed: open pages inside an added one get the content script now and are marked for a reload.
 */
export async function reconcile(changedPatterns: string[] = []): Promise<void> {
  clearAllowedCache()

  // Both reads are independent: the granted patterns and the scripts already registered.
  const [grants, registered] = await Promise.all([grantedPatterns(), chrome.scripting.getRegisteredContentScripts()])
  const diff = diffContentScripts(
    registered.map((script) => script.id),
    grants
  )

  if (diff.unregister.length > 0) {
    await chrome.scripting.unregisterContentScripts({ ids: diff.unregister.map(scriptIdFor) })
  }
  if (diff.register.length > 0) {
    await chrome.scripting.registerContentScripts(
      diff.register.map((pattern) => ({
        id: scriptIdFor(pattern),
        matches: [pattern],
        js: ['page-reader.js'],
        runAt: 'document_idle',
        persistAcrossSessions: true,
      }))
    )
  }

  const prefs = await getPrefs()

  await setPrefs({
    relatedOrigins: pruneRelated(prefs, grants),
    relatedRanges: pruneRanges(prefs.relatedRanges, grants),
    // A pause survives as long as some grant still covers it.
    pausedOrigins: prefs.pausedOrigins.filter((entry) => grants.some((grant) => isWithinPattern(entry, grant))),
  })

  const granted = new Set(grants)
  const added = changedPatterns.filter((pattern) => granted.has(pattern))

  // Each tab has its own storage key and toolbar icon, so the tabs are handled side by side.
  await Promise.all(
    (await chrome.tabs.query({})).map(async (tab) => {
      if (tab.id === undefined) {
        return
      }

      const origin = originOf(tab.url)

      if (origin && added.some((pattern) => isWithinPattern(origin, pattern))) {
        // Content scripts registered now run on the next navigation, so inject into the open page too. Requests the
        // page made before are lost, so the tab is marked until it loads again.
        await markNeedsReload(tab.id)
        await chrome.scripting
          .executeScript({
            target: { tabId: tab.id },
            files: ['page-reader.js'],
          })
          .catch(() => undefined)
      }

      const state = await getTab(tab.id)

      // Tokens go only when no grant covers the tab any more. An overlapping grant keeps monitoring alive.
      if (state && !(await isAllowedOrigin(state.origin))) {
        await serialize(() => removeTab(tab.id as number))
        clearTabRuntime(tab.id)
      }
      await renderTab(tab.id)
    })
  )
}

/** Drops related-host entries whose site or host is no longer granted. */
export function pruneRelated(prefs: Pick<Prefs, 'relatedOrigins'>, grants: string[]): Record<string, string[]> {
  const pruned: Record<string, string[]> = {}
  const granted = new Set(grants)

  for (const [site, related] of Object.entries(prefs.relatedOrigins)) {
    if (!granted.has(site)) {
      continue
    }

    const kept = related.filter((origin) => granted.has(originPattern(origin)))

    if (kept.length > 0) {
      pruned[site] = kept
    }
  }

  return pruned
}

/**
 * Drops port ranges whose site is no longer granted, or whose ports are all gone from Chrome. A range that still has
 * some granted port is kept as the user wrote it: its ports are what they were asked for.
 */
export function pruneRanges(ranges: RelatedRangeMap, grants: string[]): RelatedRangeMap {
  const pruned: RelatedRangeMap = {}
  const granted = new Set(grants)

  for (const [site, entries] of Object.entries(ranges)) {
    if (!granted.has(site)) {
      continue
    }

    const kept = entries.filter((range) => rangeOrigins(range).some((origin) => granted.has(originPattern(origin))))

    if (kept.length > 0) {
      pruned[site] = kept
    }
  }

  return pruned
}

/** Marks the open tabs of the given site patterns as needing a reload, and redraws their toolbar icon. */
export async function markOpenTabs(sites: string[]): Promise<void> {
  await Promise.all(
    (await chrome.tabs.query({})).map(async (tab) => {
      const origin = originOf(tab.url)

      if (tab.id !== undefined && origin && sites.some((site) => isWithinPattern(origin, site))) {
        await markNeedsReload(tab.id)
        await renderTab(tab.id)
      }
    })
  )
}
