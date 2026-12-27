import { currentPlatform, formatShortcut } from '@fluxuator/plugwright/lib'
import { ErrorStatus, Icon, IconName, SuccessStatus } from '@fluxuator/plugwright/ui'
import { useEffect, useState } from 'preact/hooks'

import { ClearAvailability, clearAvailability, touchesClearAvailability } from '../lib/clear-availability'
import { ClearCopiedResponse, Message } from '../lib/messages'

import statesStyles from '../popup/states.module.scss'
import styles from './shortcuts-card.module.scss'

const SHORTCUT_COMMANDS = [
  {
    name: 'quick-copy',
    title: 'Quick Copy',
    hint: 'Copy the detected token, or open the popup to choose.',
  },
  {
    name: '_execute_action',
    title: 'Open popup',
    hint: 'Open the JWT Radar popup.',
  },
  {
    name: 'clear-detected-tokens',
    title: 'Clear detected tokens',
    hint: 'Remove detected tokens from memory.',
  },
  {
    name: 'clear-copied-token',
    title: 'Clear copied token',
    hint: 'Clear the clipboard if the copied token is still on it.',
  },
] as const

/**
 * The clear commands also run from the Settings page, through the same background action as the shortcut. Quick Copy and
 * Open popup have no button: they act on the active tab, which is this Settings page.
 */
/** What a Clear now press reports on the page, next to the button. */
export interface ClearResult {
  tone: 'success' | 'neutral' | 'error'
  text: string
}

/** How long the result stays next to the button. */
export const CLEAR_RESULT_MS = 3000

const FAILED: ClearResult = { tone: 'error', text: 'Could not clear. Try again.' }

interface ClearAction {
  message: Message
  /** Turns the background's answer into the result shown next to the button. */
  report: (response: unknown) => ClearResult
  icon: IconName
  /** Which part of the session state this action clears. The button is disabled while there is nothing to clear. */
  clears: keyof ClearAvailability
  /** Tooltip of the disabled button. */
  idle: string
}

const CLEAR_ACTIONS: Partial<Record<string, ClearAction>> = {
  'clear-detected-tokens': {
    message: {
      type: 'clear-tokens',
    },
    report: (response) =>
      (response as { ok?: boolean } | undefined)?.ok ? { tone: 'success', text: 'Detected tokens cleared' } : FAILED,
    icon: 'trash2',
    clears: 'tokens',
    idle: 'No detected tokens to clear',
  },
  'clear-copied-token': {
    message: {
      type: 'clear-copied-token',
    },
    report: (response) => copiedResult(response as ClearCopiedResponse | undefined),
    icon: 'clipboardX',
    clears: 'copied',
    idle: 'No copied token to clear',
  },
}

/** The clipboard is replaced only while it still holds the copied token, so the result says which case it was. */
export function copiedResult(response: ClearCopiedResponse | undefined): ClearResult {
  if (!response?.ok) {
    return FAILED
  }
  if (response.outcome === 'cleared') {
    return { tone: 'success', text: 'Clipboard cleared' }
  }
  if (response.outcome === 'unchanged') {
    return { tone: 'neutral', text: 'The clipboard content changed. JWT Radar did not clear it.' }
  }

  return { tone: 'neutral', text: 'Nothing to clear' }
}

/** What the clear actions have to clear, kept current from session storage. */
function useClearAvailability(): ClearAvailability {
  const [available, setAvailable] = useState<ClearAvailability>({ tokens: false, copied: false })

  useEffect(() => {
    const read = (): void => {
      void chrome.storage.session.get(null).then((session) => setAvailable(clearAvailability(session)))
    }
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string): void => {
      if (area === 'session' && touchesClearAvailability(changes)) {
        read()
      }
    }

    read()

    // Kept for the cleanup, which can run after a test has removed the chrome global.
    const storageChanges = chrome.storage.onChanged

    storageChanges.addListener(onChanged)

    return () => storageChanges.removeListener(onChanged)
  }, [])

  return available
}

/** macOS modifier symbols are drawn as icons: the font glyphs are small next to a letter. */
const MODIFIER_ICONS: Partial<Record<string, IconName>> = {
  '⌥': 'optionKey',
  '⇧': 'shiftKey',
  '⌃': 'controlKey',
  '⌘': 'commandKey',
}

/** Chrome's current shortcut for each command, keyed by command name. Empty when Chrome has none. */
async function readAssigned(): Promise<Map<string, string>> {
  const commands = await chrome.commands.getAll()

  return new Map(commands.map((command) => [command.name ?? '', command.shortcut ?? '']))
}

/**
 * Shortcuts are read from Chrome, never hardcoded: the suggested keys are only defaults, and the user may have
 * changed them. Chrome does not report conflicts; a shortcut taken by another extension simply shows as unassigned.
 */
export function ShortcutsCard() {
  const [assigned, setAssigned] = useState<Map<string, string>>(() => new Map())
  const available = useClearAvailability()

  // Chrome shortcut settings live in another tab, so re-read whenever this page regains focus.
  useEffect(() => {
    const refresh = (): void => {
      void readAssigned().then(setAssigned)
    }

    refresh()
    window.addEventListener('focus', refresh)

    return () => window.removeEventListener('focus', refresh)
  }, [])

  return (
    <section className="card">
      <div className="card-title">
        <Icon name="keyboard" className={`card-icon ${styles['keyboard-icon']}`} />
        <span>Keyboard shortcuts</span>
      </div>
      <div className="shortcut-list">
        {SHORTCUT_COMMANDS.map((command) => (
          <ShortcutRow
            key={command.name}
            title={command.title}
            hint={command.hint}
            shortcut={assigned.get(command.name) ?? ''}
            action={CLEAR_ACTIONS[command.name]}
            available={available}
          />
        ))}
        {/* Chrome keeps a shortcut the user set on the old Quick Copy command, so the new one may start unassigned. */}
        {!assigned.get('quick-copy') && (
          <p className="hint">Quick Copy has no shortcut yet. Assign one in Configure shortcuts.</p>
        )}
      </div>
      <div className={styles['shortcut-footer']}>
        <span className="muted">Shortcuts are managed by Chrome.</span>
        <button
          type="button"
          className={`link ${styles['shortcut-config']}`}
          onClick={() => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}
        >
          Configure shortcuts
          <Icon name="external" className="external-mark" />
        </button>
      </div>
    </section>
  )
}

interface ShortcutRowProps {
  title: string
  hint: string
  shortcut: string
  action?: ClearAction
  available: ClearAvailability
}

/** One row: the command, its description, and the shortcut Chrome currently assigns (or "Not assigned"). */
function ShortcutRow({ title, hint, shortcut, action, available }: ShortcutRowProps) {
  const keys = formatShortcut(shortcut, currentPlatform())

  return (
    <div className={styles['shortcut-row']}>
      <div>
        <div className="pref-title">{title}</div>
        <p className="pref-hint">{hint}</p>
        {action && <ClearNow title={title} action={action} enabled={available[action.clears]} />}
      </div>
      {keys ? (
        <span className={styles['keycaps']}>
          <span className="sr-only">{keys.map((key) => key.spoken).join(' ')}</span>
          {keys.map((key) => (
            <kbd key={`${key.label}-${key.spoken}`} className={styles['keycap']} aria-hidden="true">
              {keycapContent(key.label)}
            </kbd>
          ))}
        </span>
      ) : (
        <span className={`muted ${styles['shortcut-empty']}`}>Not assigned</span>
      )}
    </div>
  )
}

function keycapContent(label: string) {
  const icon = MODIFIER_ICONS[label]

  return icon ? <Icon name={icon} className={styles['keycap-icon']} /> : label
}

interface ClearNowProps {
  title: string
  action: ClearAction
  enabled: boolean
}

/** Clear now with its result on the same line, so showing the result never changes the row height. */
function ClearNow({ title, action, enabled }: ClearNowProps) {
  const [result, setResult] = useState<ClearResult | null>(null)

  useEffect(() => {
    if (result === null) {
      return
    }

    const timer = setTimeout(() => setResult(null), CLEAR_RESULT_MS)

    return () => clearTimeout(timer)
  }, [result])

  const clear = async (): Promise<void> => {
    try {
      setResult(action.report(await chrome.runtime.sendMessage(action.message)))
    } catch {
      setResult(FAILED)
    }
  }

  return (
    <div className={styles['shortcut-action-row']}>
      <button
        type="button"
        className={`link secondary ${statesStyles['link-with-icon']}`}
        aria-label={`${title} now`}
        title={enabled ? undefined : action.idle}
        disabled={!enabled}
        onClick={() => void clear()}
      >
        <Icon name={action.icon} className={statesStyles['link-icon']} />
        Clear now
      </button>
      {/* Always in the page, so the screen reader hears it when it is filled. It takes no room while empty. */}
      <span className={styles['shortcut-result']} role="status">
        {result && <ClearResultText result={result} />}
      </span>
    </div>
  )
}

interface ClearResultTextProps {
  result: ClearResult
}

function ClearResultText({ result }: ClearResultTextProps) {
  if (result.tone === 'success') {
    return <SuccessStatus>{result.text}</SuccessStatus>
  }
  if (result.tone === 'error') {
    return <ErrorStatus>{result.text}</ErrorStatus>
  }

  return <span className="muted">{result.text}</span>
}
