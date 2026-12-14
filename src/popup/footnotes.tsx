import { currentPlatform, Platform } from '../lib/shortcut-format'
import { Icon } from '../ui/icon'

/** Chrome's own shortcut for opening DevTools, so the hint tells the reader how to reach the JWT Radar tab. */
export function devToolsHint(platform: Platform): string {
  const keys = platform === 'mac' ? '\u2325\u2318I' : 'Ctrl+Shift+I'

  return `Press ${keys} and select the JWT Radar tab.`
}

/** Information only: not a link or a button. The title carries the DevTools accent, the description is secondary. */
export function InspectHint({ platform = currentPlatform() }: { platform?: Platform }) {
  return (
    <div className="inspect-hint">
      <Icon name="code" className="inspect-icon" />
      <div>
        <p className="inspect-title">Inspect tokens in DevTools</p>
        <p className="inspect-description">{devToolsHint(platform)}</p>
      </div>
    </div>
  )
}

/** Result of the last copy. The id changes on every copy, so a repeated message is announced again. */
export interface CopyNotice {
  ok: boolean
  id: number
}

/**
 * One line under the token list, always rendered so that showing or hiding a result never moves the layout. The
 * live region is the only announcement: it says "Copied to clipboard" or the failure, and the check is decorative.
 */
export function CopyStatus({ notice }: { notice: CopyNotice | null }) {
  return (
    <div className="copy-status" role="status" aria-live="polite">
      {notice?.ok === true && (
        <span key={notice.id} className="copy-status-ok">
          <Icon name="check" className="copy-status-icon" />
          <span>Copied to clipboard</span>
        </span>
      )}
      {notice?.ok === false && (
        <span key={notice.id} className="copy-status-error">
          Could not copy the token. Try again.
        </span>
      )}
    </div>
  )
}
