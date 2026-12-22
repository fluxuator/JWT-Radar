import { ComponentChildren } from 'preact'

import { Icon } from './icon'

/**
 * The validation message under a field. A plain line with an icon, never a status badge: no fill, no border, no pill.
 * Give it an `id` and point the field at it with `aria-describedby`, so screen readers read it with the field.
 */
export function FieldError({ id, children }: { id: string; children: ComponentChildren }) {
  return (
    <p id={id} className="field-error" role="alert">
      <Icon name="alertCircle" className="field-error-icon" />
      <span>{children}</span>
    </p>
  )
}
