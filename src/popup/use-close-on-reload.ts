import { useEffect } from 'preact/hooks'

/**
 * Closes the popup when its tab starts loading. The popup stays open when the page is reloaded with the keyboard,
 * and it would go on saying "reload this page" about a page that was just reloaded.
 */
const closePopup = (): void => window.close()

export function useCloseOnReload(tabId: number | undefined, active: boolean, close: () => void = closePopup) {
  useEffect(() => {
    if (!active || tabId === undefined) {
      return
    }

    const listener = (updatedId: number, change: { status?: string }): void => {
      if (updatedId === tabId && change.status === 'loading') {
        close()
      }
    }

    // Kept for the cleanup, which can run after a test has removed the chrome global.
    const tabUpdates = chrome.tabs.onUpdated

    tabUpdates.addListener(listener)

    return () => tabUpdates.removeListener(listener)
  }, [tabId, active, close])
}
