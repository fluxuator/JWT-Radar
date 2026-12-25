import { applyTheme } from '@fluxuator/plugwright/lib'
import { useCallback, useEffect, useState } from 'preact/hooks'

import { getPrefs, Prefs } from '../lib/prefs'

import { FooterLinks, PageHeader, SupportLine, TrustBlock } from './page-chrome'
import { PreferencesCard } from './preferences-card'
import { SecurityCard } from './security-card'
import { ShortcutsCard } from './shortcuts-card'
import { SupportCard } from './support-card'
import { WebsitesCard } from './websites-card'

/**
 * The settings page. Stored preferences and Chrome's granted sites are read here and passed down. A change in
 * any extension page, a permission change in Chrome, or a new grant reloads both, so every card stays in step.
 */
interface Snapshot {
  prefs: Prefs
  grants: string[]
}

/** Stored preferences and Chrome's granted origins, read together so the cards always see a consistent pair. */
async function readSnapshot(): Promise<Snapshot> {
  const [prefs, permissions] = await Promise.all([getPrefs(), chrome.permissions.getAll()])

  return { prefs, grants: permissions.origins ?? [] }
}

interface OptionsPageProps {
  version: string
}

export function OptionsPage({ version }: OptionsPageProps) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const reload = useCallback(async (): Promise<void> => setSnapshot(await readSnapshot()), [])

  useEffect(() => {
    const onPermissions = (): void => void reload()
    const onStorage = (_changes: unknown, area: string): void => {
      if (area === 'local') {
        void reload()
      }
    }

    void readSnapshot().then(setSnapshot)

    // Kept for the cleanup, which can run after a test has removed the chrome global.
    const storageChanges = chrome.storage.onChanged
    const permissionsAdded = chrome.permissions.onAdded
    const permissionsRemoved = chrome.permissions.onRemoved

    permissionsAdded.addListener(onPermissions)
    permissionsRemoved.addListener(onPermissions)
    storageChanges.addListener(onStorage)

    return () => {
      permissionsAdded.removeListener(onPermissions)
      permissionsRemoved.removeListener(onPermissions)
      storageChanges.removeListener(onStorage)
    }
  }, [reload])

  const prefs = snapshot?.prefs ?? null
  const grants = snapshot?.grants ?? []

  const theme = prefs?.theme

  useEffect(() => {
    if (theme !== undefined) {
      applyTheme(theme)
    }
  }, [theme])

  if (prefs === null) {
    return null
  }

  return (
    <>
      <PageHeader version={version} />
      <div className="cards">
        <div className="column">
          <WebsitesCard prefs={prefs} grants={grants} reload={reload} />
          <ShortcutsCard />
        </div>
        <div className="column">
          <PreferencesCard prefs={prefs} />
          <SecurityCard prefs={prefs} />
        </div>
      </div>
      <SupportCard />
      <TrustBlock />
      <SupportLine />
      <FooterLinks />
    </>
  )
}
