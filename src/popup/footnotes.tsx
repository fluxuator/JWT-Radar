import { currentPlatform, Platform } from '@fluxuator/plugwright/lib'
import { ErrorStatus, Icon, SuccessStatus } from '@fluxuator/plugwright/ui'

import styles from './footnotes.module.scss'

/** The one extra instruction Chrome allows: it has no API to open DevTools on a given panel. */
export const DEVTOOLS_TOOLTIP = 'Open DevTools and select the JWT Radar panel.'

/** Chrome's own shortcut for opening DevTools, as the keycap shows it and as a screen reader says it. */
export function devToolsShortcut(platform: Platform): { label: string; spoken: string } {
  return platform === 'mac'
    ? { label: '⌥⌘I', spoken: 'Option Command I' }
    : { label: 'Ctrl+Shift+I', spoken: 'Control Shift I' }
}

interface DevToolsInfoProps {
  platform?: Platform
  collapsed?: boolean
}

/**
 * One line under the token list: the DevTools icon, the text and the shortcut right after it. Information only: not a
 * link or a button, because Chrome cannot open DevTools on a chosen panel. The extra step is the tooltip, and it is
 * also read by screen readers, so it does not depend on hovering.
 */
/** `collapsed` hides the block completely, margins included: the compact layout gives its space to the token list. */
export function DevToolsInfo({ platform = currentPlatform(), collapsed = false }: DevToolsInfoProps) {
  const shortcut = devToolsShortcut(platform)

  return (
    <div
      className={`${styles['devtools-info']}${collapsed ? ` ${styles['is-collapsed']}` : ''}`}
      title={DEVTOOLS_TOOLTIP}
      aria-hidden={collapsed || undefined}
    >
      <Icon name="code" className="devtools-info-icon" />
      <span className={styles['devtools-info-text']}>Detailed inspection in DevTools</span>
      <kbd className={styles['devtools-keycap']} aria-hidden="true">
        {shortcut.label}
      </kbd>
      <span className="sr-only">
        {shortcut.spoken}. {DEVTOOLS_TOOLTIP}
      </span>
    </div>
  )
}

/** What the last clipboard operation did. The id changes every time, so a repeated message is announced again. */
export interface ClipboardFeedback {
  kind: 'copied' | 'cleared' | 'failed'
  id: number
}

interface ClipboardFeedbackLineProps {
  feedback: ClipboardFeedback | null
}

/**
 * The result of a clipboard operation, at the right end of the "Detected tokens" row. The row always has the same
 * height, so showing or hiding the message never moves anything. The live region is the only announcement. The message
 * fades in and out on its own (CSS), and the app removes it after the same two seconds.
 */
export function ClipboardFeedbackLine({ feedback }: ClipboardFeedbackLineProps) {
  return (
    <div className={styles['clipboard-feedback']} role="status" aria-live="polite">
      {feedback?.kind === 'copied' && (
        <SuccessStatus key={feedback.id} icon="circleCheck">
          Copied to clipboard
        </SuccessStatus>
      )}
      {feedback?.kind === 'cleared' && (
        <SuccessStatus key={feedback.id} icon="circleCheck">
          Clipboard cleared
        </SuccessStatus>
      )}
      {feedback?.kind === 'failed' && <ErrorStatus key={feedback.id}>Could not copy. Try again.</ErrorStatus>}
    </div>
  )
}
