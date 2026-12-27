import { evaluatePattern, freshPatterns, withoutPath } from '@fluxuator/plugwright/lib'
import { SuccessStatus } from '@fluxuator/plugwright/ui'
import { useEffect, useMemo, useState } from 'preact/hooks'

import { SITE_ADDED_HASH } from '../lib/site-added'

import { PortRangeHelp } from './site-help'

import styles from './add-site.module.scss'

interface AddSiteProps {
  grants: string[]
  reload: () => Promise<void>
}

export function AddSite({ grants, reload }: AddSiteProps) {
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
    <div className={styles['add-block']}>
      <div className={styles['add-row']}>
        <input
          type="text"
          placeholder="*://*.example.com/*"
          aria-label="Website or match pattern"
          aria-describedby="add-scope add-error"
          autoComplete="off"
          spellcheck={false} // Lowercase on purpose: Preact ignores `spellCheck`, and the field would stay spellchecked.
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
      <p className={`muted-text ${styles['scope']}`} id="add-scope" aria-live="polite">
        {checked.valid ? checked.preview : ''}
      </p>
      <p className={`muted-text ${styles['scope']}`} aria-live="polite">
        {status}
      </p>
      {/* Always in the page, so the screen reader hears it when it is filled. It takes no room while empty. */}
      <p className={styles['add-notice']} role="status">
        {added && <SuccessStatus>Website added. Reload its open tabs to start scanning.</SuccessStatus>}
      </p>
      <p className="hint">You can use Chrome match patterns.</p>
      <p className="hint">JWT Radar scans only the websites you allow.</p>
      <div className={`hint ${styles['range-hint']}`}>
        <span>
          Port range shortcut: <code>localhost:8000-8005</code>
        </span>
        <PortRangeHelp />
      </div>
    </div>
  )
}
