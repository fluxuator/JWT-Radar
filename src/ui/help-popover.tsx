import { ReactNode, useEffect, useRef, useState } from 'react'

export interface HelpPopoverProps {
  /** Id of the popover. The trigger points to it with aria-controls. */
  id: string
  /** Accessible name of the dialog. */
  dialogLabel: string
  /** Class of the trigger button: the Settings icon or a popup text link. */
  triggerClassName: string
  /** Accessible name of the trigger, when its content is only an icon. */
  triggerLabel?: string
  triggerContent: ReactNode
  /** Opens above a text trigger and centred (popup). Without it the popover opens below, aligned right (Settings). */
  above?: boolean
  children: ReactNode
}

/**
 * A trigger that shows a dialog next to it. Escape and a click outside close it. The popover stays in the page's
 * layout only while open, so an open popover never changes the height of the page it sits in.
 */
export function HelpPopover({
  id,
  dialogLabel,
  triggerClassName,
  triggerLabel,
  triggerContent,
  above = false,
  children,
}: HelpPopoverProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    const onPointer = (event: MouseEvent): void => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onPointer)

    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onPointer)
    }
  }, [open])

  return (
    <div className="help" ref={containerRef}>
      <button
        type="button"
        className={triggerClassName}
        aria-label={triggerLabel}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {triggerContent}
      </button>
      <div
        className={above ? 'help-popover help-popover-above' : 'help-popover'}
        id={id}
        role="dialog"
        aria-label={dialogLabel}
        hidden={!open}
      >
        {children}
      </div>
    </div>
  )
}
