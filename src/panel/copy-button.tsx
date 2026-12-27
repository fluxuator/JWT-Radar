import { announce, copyText, Icon } from '@fluxuator/plugwright/ui'
import { useEffect, useRef, useState } from 'preact/hooks'

import { CopyOrigin } from '../lib/clipboard-cleanup'
import { Message } from '../lib/messages'

import styles from './copy-button.module.scss'

const COPY_FEEDBACK_MS = 1500

/** Every label the text button can show. All of them take space, so the button keeps one width in every state. */
const STATE_LABELS = ['Copied', 'Copy failed'] as const

interface CopyResult {
  /** The exact text that was copied. A result belongs to that text only. */
  text: string
  ok: boolean
}

interface CopyButtonProps {
  label: string
  text: string
  tokenForCleanup?: string
  iconOnly?: boolean
  primary?: boolean
  /** Which view made the copy. The clipboard feedback of that view is the only feedback it shows. */
  origin?: CopyOrigin
  /** Called with the identity of a successful token copy, so the view can show that copy's feedback. */
  onCopied?: (copyId: string) => void
}

/**
 * Copies text and shows the result for a moment: the copy icon, then a check after a successful write or an alert mark
 * after a failure. Feedback belongs to the copied text: once the text changes, no confirmation is shown for the new
 * text, even inside the feedback window. Only the raw token copy passes tokenForCleanup, so its success can schedule
 * clipboard cleanup in the background. The text variant keeps one width in every state, sized by its longest label.
 * The icon variant keeps its label as its accessible name.
 */
export function CopyButton({
  label,
  text,
  tokenForCleanup,
  iconOnly = false,
  primary = false,
  origin = 'detected',
  onCopied,
}: CopyButtonProps) {
  const [result, setResult] = useState<CopyResult | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const current = result?.text === text ? result : null
  const state = current === null ? 'idle' : current.ok ? 'copied' : 'failed'

  const copy = async (): Promise<void> => {
    const ok = await copyText(text)

    setResult({ text, ok })
    announce(ok ? 'Copied to clipboard' : 'Copy failed')
    if (ok && tokenForCleanup) {
      const copyId = crypto.randomUUID()
      const message: Message = {
        type: 'copied-token',
        token: tokenForCleanup,
        tabId: chrome.devtools.inspectedWindow.tabId,
        origin,
        copyId,
      }

      void chrome.runtime.sendMessage(message)
      onCopied?.(copyId)
    }
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setResult(null), COPY_FEEDBACK_MS)
  }

  const shown = state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label
  const icon = state === 'copied' ? 'check' : state === 'failed' ? 'alertCircle' : 'copy'

  if (iconOnly) {
    const className = [styles['copy-icon-button'], state === 'copied' && 'copied', state === 'failed' && 'danger']
      .filter(Boolean)
      .join(' ')

    return (
      <button type="button" className={className} aria-label={shown} title={shown} onClick={() => void copy()}>
        <Icon name={icon} className={styles['copy-glyph']} />
      </button>
    )
  }

  const className = ['button', 'compact', styles['copy-button'], primary && 'primary', state === 'failed' && 'danger']
    .filter(Boolean)
    .join(' ')

  return (
    <button type="button" className={className} onClick={() => void copy()}>
      <Icon name={icon} className="button-icon" />
      {/* Every label is laid out in one cell; only the current one is visible. Hidden sizes never reach the name. */}
      <span className="stable-label">
        {[label, ...STATE_LABELS].map((sized) => (
          <span key={sized} className="stable-label-size" aria-hidden="true">
            {sized}
          </span>
        ))}
        <span className="stable-label-text">{shown}</span>
      </span>
    </button>
  )
}
