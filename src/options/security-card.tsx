import { useEffect, useState } from 'react'

import { CLIPBOARD_PERMISSIONS, CLIPBOARD_TIMEOUT_OPTIONS_MS, ClipboardTimeoutMs } from '../lib/clipboard-cleanup'
import { Message } from '../lib/messages'
import { getPrefs, Prefs, setPrefs } from '../lib/prefs'
import { RETENTION_OPTIONS, RetentionMs } from '../lib/retention'
import { announce } from '../ui/announce'
import { Icon } from '../ui/icon'

import { PrefItem, SelectField, Toggle } from './controls'

export function SecurityCard({ prefs }: { prefs: Prefs }) {
  const [hint, setHint] = useState('')
  const [status, setStatus] = useState('')

  // A permission revoked in Chrome turns the feature off here too, so the switch never claims a state it cannot keep.
  useEffect(() => {
    void (async () => {
      // Permission state and stored preferences are independent reads.
      const [granted, current] = await Promise.all([chrome.permissions.contains(CLIPBOARD_PERMISSIONS), getPrefs()])

      if (!granted && current.autoClearClipboard) {
        await setPrefs({ autoClearClipboard: false })
      }
    })()
  }, [])

  // Asks for clipboardRead only when the user turns auto-clear on. Denied means the switch stays off.
  const setAutoClear = (enabled: boolean): void => {
    if (!enabled) {
      void setPrefs({ autoClearClipboard: false })

      return
    }

    void chrome.permissions.request(CLIPBOARD_PERMISSIONS).then(async (granted) => {
      if (!granted) {
        setHint(
          'Not enabled. JWT Radar needs permission to read the clipboard, so it can check that the copied token is still there.'
        )

        return
      }

      await setPrefs({ autoClearClipboard: true })
      setHint('')
    })
  }

  const clearTokens = (): void => {
    const message: Message = { type: 'clear-tokens' }

    void chrome.runtime.sendMessage(message).then(() => {
      setStatus('Cleared. Tokens that are still on a page are detected again.')
      announce('Tokens cleared')
    })
  }

  return (
    <section className="card security-card">
      <div className="card-title">
        <Icon name="shieldCheck" className="card-icon" />
        <span>Security</span>
      </div>
      <p className="pref-hint">
        Clipboard timeout sets how long a copied token stays on the clipboard. When it passes, JWT Radar replaces the
        token with a space, but only if the clipboard still holds the token it copied. Auto-clear turns this on.
      </p>
      <PrefItem
        title="Auto-clear clipboard"
        hint="Automatically clear copied tokens from the clipboard. Only clears if the copied token is still there."
        control={<Toggle label="Auto-clear clipboard" checked={prefs.autoClearClipboard} onChange={setAutoClear} />}
      />
      <PrefItem
        title="Clipboard timeout"
        hint="Delay before clearing a copied token."
        control={
          <SelectField<ClipboardTimeoutMs>
            label="Clipboard timeout"
            wide
            options={CLIPBOARD_TIMEOUT_OPTIONS_MS.map((ms) => ({ value: ms, label: timeoutLabel(ms) }))}
            value={prefs.clipboardTimeoutMs}
            disabled={!prefs.autoClearClipboard}
            onChange={(value) => void setPrefs({ clipboardTimeoutMs: value })}
          />
        }
      />
      <p className="pref-hint" aria-live="polite">
        {hint}
      </p>
      <PrefItem
        title="Token retention"
        hint="Time since the token was last detected on an allowed site. Browser session keeps tokens until the browser closes."
        control={
          <SelectField<RetentionMs>
            label="Token retention"
            wide
            options={RETENTION_OPTIONS.map((option) => ({ value: option.ms, label: option.label }))}
            value={prefs.tokenRetentionMs}
            onChange={(value) => void setPrefs({ tokenRetentionMs: value })}
          />
        }
      />
      <div className="pref-item pref-last">
        <div>
          <div className="pref-title">Session data</div>
          <p className="pref-hint">Remove all detected tokens. A pending clipboard cleanup is kept.</p>
        </div>
        <button type="button" className="button" onClick={clearTokens}>
          Clear tokens
        </button>
      </div>
      <p className="pref-hint" aria-live="polite">
        {status}
      </p>
    </section>
  )
}

function timeoutLabel(ms: number): string {
  return ms < 60_000 ? `${ms / 1000} seconds` : `${ms / 60_000} minute${ms === 60_000 ? '' : 's'}`
}
