import { useEffect, useRef, useState } from 'react'

import { Message } from '../lib/messages'
import { announce } from '../ui/announce'
import { copyText } from '../ui/copy-text'
import { Icon } from '../ui/icon'

const COPY_FEEDBACK_MS = 1500

type CopyState = 'idle' | 'copied' | 'failed'

/**
 * Copies text and shows the result for a moment: the copy icon, then a green check after a successful write or an
 * alert mark after a failure. Only the raw token copy passes tokenForCleanup, so its success can schedule clipboard
 * cleanup in the background. The text variant keeps one width in every state, so the result never moves anything.
 * The icon variant keeps its label as its accessible name.
 */
export function CopyButton({
  label,
  text,
  tokenForCleanup,
  iconOnly = false,
  primary = false,
}: {
  label: string
  text: string
  tokenForCleanup?: string
  iconOnly?: boolean
  primary?: boolean
}) {
  const [state, setState] = useState<CopyState>('idle')
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const copy = async (): Promise<void> => {
    const ok = await copyText(text)

    setState(ok ? 'copied' : 'failed')
    announce(ok ? 'Copied to clipboard' : 'Copy failed')
    if (ok && tokenForCleanup) {
      const message: Message = {
        type: 'copied-token',
        token: tokenForCleanup,
        tabId: chrome.devtools.inspectedWindow.tabId,
      }

      void chrome.runtime.sendMessage(message)
    }
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setState('idle'), COPY_FEEDBACK_MS)
  }

  const shown = state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label
  const icon = state === 'copied' ? 'check' : state === 'failed' ? 'alertCircle' : 'copy'

  if (iconOnly) {
    const className = ['copy-icon-button', state === 'copied' && 'copied', state === 'failed' && 'danger']
      .filter(Boolean)
      .join(' ')

    return (
      <button type="button" className={className} aria-label={shown} title={shown} onClick={() => void copy()}>
        <Icon name={icon} className="copy-glyph" />
      </button>
    )
  }

  const className = ['button', 'copy-button', primary && 'primary', state === 'failed' && 'danger']
    .filter(Boolean)
    .join(' ')

  return (
    <button type="button" className={className} onClick={() => void copy()}>
      <Icon name={icon} className="button-icon" />
      <span>{shown}</span>
    </button>
  )
}
