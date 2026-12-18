import { Icon } from './icon'

/** Section help sits beside a section heading. Inline help sits right after a label or count badge. */
export type HelpIconSize = 'section' | 'inline'

/**
 * The one Help icon: circle-help at a 1.75px stroke. Its colour comes from --help-icon (hover --help-icon-hover),
 * never from the text around it. Use it inside a HelpPopover trigger, which gives the 24px hit area.
 */
export function HelpIcon({ size }: { size: HelpIconSize }) {
  return <Icon name="help" className={`help-icon help-icon-${size}`} strokeWidth={1.75} />
}
