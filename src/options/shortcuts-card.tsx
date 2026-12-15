import { useEffect, useState } from 'react'

import { Message } from '../lib/messages'
import { currentPlatform, formatShortcut } from '../lib/shortcut-format'
import { announce } from '../ui/announce'
import { Icon } from '../ui/icon'
import { IconName } from '../ui/icons'

const SHORTCUT_COMMANDS = [
  { name: 'quick-copy', title: 'Quick Copy', hint: 'Copy the detected token, or open the popup to choose.' },
  { name: '_execute_action', title: 'Open popup', hint: 'Open the JWT Radar popup.' },
  { name: 'clear-detected-tokens', title: 'Clear detected tokens', hint: 'Remove detected tokens from memory.' },
  {
    name: 'clear-copied-token',
    title: 'Clear copied token',
    hint: 'Clear the clipboard if the copied token is still present.',
  },
] as const

/**
 * The clear commands also run from the Settings page, through the same background action as the shortcut. Quick Copy and
 * Open popup have no button: they act on the active tab, which is this Settings page.
 */
const CLEAR_ACTIONS: Partial<Record<string, { message: Message; done: string }>> = {
  'clear-detected-tokens': { message: { type: 'clear-tokens' }, done: 'Tokens cleared' },
  'clear-copied-token': {
    message: { type: 'clear-copied-token' },
    done: 'Copied token cleared if it was still on the clipboard',
  },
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
        <Icon name="keyboard" className="card-icon keyboard-icon" />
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
          />
        ))}
        {/* Chrome keeps a shortcut the user set on the old Quick Copy command, so the new one may start unassigned. */}
        {!assigned.get('quick-copy') && (
          <p className="hint">Quick Copy has no shortcut yet. Assign one in Configure shortcuts.</p>
        )}
      </div>
      <div className="shortcut-footer">
        <span className="muted">Shortcuts are managed by Chrome.</span>
        <button
          type="button"
          className="link shortcut-config"
          onClick={() => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}
        >
          Configure shortcuts
          <Icon name="external" className="external-mark" />
        </button>
      </div>
    </section>
  )
}

/** One row: the command, its description, and the shortcut Chrome currently assigns (or "Not assigned"). */
function ShortcutRow({
  title,
  hint,
  shortcut,
  action,
}: {
  title: string
  hint: string
  shortcut: string
  action?: { message: Message; done: string }
}) {
  const keys = formatShortcut(shortcut, currentPlatform())

  return (
    <div className="shortcut-row">
      <div>
        <div className="pref-title">{title}</div>
        <p className="pref-hint">{hint}</p>
        {action && (
          <button
            type="button"
            className="button"
            aria-label={`${title} now`}
            onClick={() => {
              void chrome.runtime.sendMessage(action.message).then(() => announce(action.done))
            }}
          >
            Clear now
          </button>
        )}
      </div>
      {keys ? (
        <span className="keycaps">
          <span className="sr-only">{keys.map((key) => key.spoken).join(' ')}</span>
          {keys.map((key) => (
            <kbd key={`${key.label}-${key.spoken}`} className="keycap" aria-hidden="true">
              {keycapContent(key.label)}
            </kbd>
          ))}
        </span>
      ) : (
        <span className="muted shortcut-empty">Not assigned</span>
      )}
    </div>
  )
}

function keycapContent(label: string) {
  const icon = MODIFIER_ICONS[label]

  return icon ? <Icon name={icon} className="keycap-icon" /> : label
}
