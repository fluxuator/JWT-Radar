import { Icon } from './icon'

/**
 * Removes one detected token from its tab's list. Shared by the popup and the DevTools panel. It is a sibling of the
 * card's copy control, never inside it, so the card stays one control. No confirmation: the token can be detected again.
 */
export function RemoveTokenButton({ onRemove }: { onRemove: () => void }) {
  return (
    <button type="button" className="token-remove" aria-label="Remove token" title="Remove token" onClick={onRemove}>
      <Icon name="trash2" className="token-remove-icon" />
    </button>
  )
}
