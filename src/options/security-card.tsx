import { PrefItem, SelectField, Toggle } from '@fluxuator/plugwright/settings'
import { Icon } from '@fluxuator/plugwright/ui'
import { useEffect, useRef, useState } from 'preact/hooks'

import { CLIPBOARD_PERMISSIONS, CLIPBOARD_TIMEOUT_OPTIONS_MS, ClipboardTimeoutMs } from '../lib/clipboard-cleanup'
import { getPrefs, Prefs, setPrefs } from '../lib/prefs'
import { RETENTION_OPTIONS, RetentionMs } from '../lib/retention'
import { isSecurityHash } from '../lib/security-link'

interface SecurityCardProps {
  prefs: Prefs
}

export function SecurityCard({ prefs }: SecurityCardProps) {
  const [hint, setHint] = useState('')
  const autoClearRef = useRef<HTMLInputElement>(null)

  // The popup's clipboard tip links to this switch: scroll to it and focus it, then drop the hash.
  useEffect(() => {
    if (isSecurityHash(window.location.hash)) {
      autoClearRef.current?.focus()
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [])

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
        hint="Clear copied tokens from the clipboard after a delay. JWT Radar clears the clipboard only if the copied token is still there."
        control={
          <Toggle
            label="Auto-clear clipboard"
            checked={prefs.autoClearClipboard}
            onChange={setAutoClear}
            inputRef={autoClearRef}
          />
        }
      />
      <PrefItem
        title="Clipboard timeout"
        hint="Time before JWT Radar clears a copied token."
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
        hint="Time since JWT Radar last detected the token on an allowed website. Browser session keeps tokens until the browser closes."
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
    </section>
  )
}

function timeoutLabel(ms: number): string {
  return ms < 60_000 ? `${ms / 1000} seconds` : `${ms / 60_000} minute${ms === 60_000 ? '' : 's'}`
}
