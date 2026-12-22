import { useEffect } from 'preact/hooks'

/**
 * Closes the popup when its tab starts loading. The popup stays open when the page is reloaded with the keyboard,
 * and it would go on saying "reload this page" about a page that was just reloaded.
 */
export function useCloseOnReload(tabId: number | undefined, active: boolean, close: () => void = () => window.close()) {
  useEffect(() => {
    if (!active || tabId === undefined) {
      return
    }

    const listener = (updatedId: number, change: { status?: string }): void => {
      if (updatedId === tabId && change.status === 'loading') {
        close()
      }
    }

    chrome.tabs.onUpdated.addListener(listener)

    return () => chrome.tabs.onUpdated.removeListener(listener)
  }, [tabId, active, close])
}
