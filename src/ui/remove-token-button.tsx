import { Icon } from './icon'

/**
 * Removes one detected token from its tab's list. Shared by the popup and the DevTools panel. It is a sibling of the
 * card's copy control, never inside it. No confirmation: the token can be detected again. It removes the token from
 * JWT Radar's cache only. It does not invalidate or revoke anything on the website.
 */
export function RemoveTokenButton({
  onRemove,
  label = 'Remove token',
  tooltip = label,
  className = 'token-remove',
  inert = false,
}: {
  onRemove: () => void
  /** Accessible name. */
  label?: string
  /** Tooltip text. */
  tooltip?: string
  /** `token-remove` is the DevTools corner button. The popup passes its own class and takes the shared colours. */
  className?: string
  /** Takes the button out of focus and out of the accessibility tree while another control covers its place. */
  inert?: boolean
}) {
  return (
    <button
      type="button"
      className={`token-remove ${className === 'token-remove' ? '' : className}`.trim()}
      aria-label={label}
      title={tooltip}
      inert={inert}
      onClick={onRemove}
    >
      <Icon name="trash2" className="token-remove-icon" />
    </button>
  )
}
