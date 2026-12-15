import { ReactNode, useEffect, useRef, useState } from 'react'

import { Icon } from './icon'

export interface HelpPopoverProps {
  /** Id of the popover. The trigger points to it with aria-controls. */
  id: string
  /** Accessible name of the dialog. Ignored when a heading is given: the heading names the dialog. */
  dialogLabel: string
  /** Class of the trigger button: the Settings icon or a popup text link. */
  triggerClassName: string
  /** Accessible name of the trigger, when its content is only an icon. */
  triggerLabel?: string
  triggerContent: ReactNode
  /**
   * A visible heading with a Close button. With it the popover also moves focus to Close when it opens, and gives
   * focus back to the trigger when it is dismissed with Escape or Close.
   */
  heading?: string
  /** Fills the popup width and sits at its top (popup). Without it the popover opens below its trigger (Settings). */
  sheet?: boolean
  children: ReactNode
}

/**
 * A trigger that shows a dialog next to it. Escape and a click outside close it. The popover is absolutely
 * positioned, so an open popover never changes the height of the page it sits in.
 */
export function HelpPopover({
  id,
  dialogLabel,
  triggerClassName,
  triggerLabel,
  triggerContent,
  heading,
  sheet = false,
  children,
}: HelpPopoverProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = `${id}-title`

  const dismiss = (): void => {
    setOpen(false)

    // Only a popover with a heading takes focus when it opens, so only it has to give focus back.
    if (heading !== undefined) {
      triggerRef.current?.focus()
    }
  }

  useEffect(() => {
    if (!open) {
      return
    }

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false)

        if (heading !== undefined) {
          triggerRef.current?.focus()
        }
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
  }, [open, heading])

  useEffect(() => {
    if (open && heading !== undefined) {
      closeRef.current?.focus()
    }
  }, [open, heading])

  return (
    <div className="help" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClassName}
        aria-label={triggerLabel}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => (open ? dismiss() : setOpen(true))}
      >
        {triggerContent}
      </button>
      <div
        className={sheet ? 'help-popover help-popover-sheet' : 'help-popover'}
        id={id}
        role="dialog"
        aria-label={heading === undefined ? dialogLabel : undefined}
        aria-labelledby={heading === undefined ? undefined : titleId}
        hidden={!open}
      >
        {heading !== undefined && (
          <div className="help-head">
            <p className="help-title" id={titleId}>
              {heading}
            </p>
            <button ref={closeRef} type="button" className="help-close" aria-label="Close" onClick={dismiss}>
              <Icon name="close" className="help-close-icon" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
