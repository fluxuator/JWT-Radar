import { ReactNode } from 'react'

import { Icon } from './icon'

/** A short confirmation in the success colour, with a check mark. Shared by the popup, the support card and Settings. */
export function SuccessStatus({ children }: { children: ReactNode }) {
  return (
    <span className="copy-status-ok">
      <Icon name="check" className="copy-status-icon" />
      <span>{children}</span>
    </span>
  )
}
