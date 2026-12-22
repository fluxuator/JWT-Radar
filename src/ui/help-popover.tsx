import { ComponentChildren, createPortal } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

import { Icon } from './icon'

/** Width of the Settings popover in theme.css. Used to place it so its right edge lines up with the trigger. */
const SETTINGS_POPOVER_WIDTH = 320
/** Gap between the trigger and the popover, and the minimum distance to the viewport edge. */
const GAP = 6
const EDGE = 8

export interface HelpPopoverProps {
  /** Id of the popover. The trigger points to it with aria-controls. */
  id: string
  /** Accessible name of the dialog. Ignored when a heading is given: the heading names the dialog. */
  dialogLabel: string
  /** Class of the trigger button: the Settings icon or a popup text link. */
  triggerClassName: string
  /** Accessible name of the trigger, when its content is only an icon. */
  triggerLabel?: string
  triggerContent: ComponentChildren
  /**
   * A visible heading with a Close button. With it the popover also moves focus to Close when it opens, and gives
   * focus back to the trigger when it is dismissed with Escape or Close.
   */
  heading?: string
  /** Fills the popup width and sits at its top (popup). Without it the popover opens below its trigger (Settings). */
  sheet?: boolean
  children: ComponentChildren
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
  const popoverRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  /** Where a Settings popover sits on the page. It is fixed to the viewport, so no scroll box can clip it. */
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null)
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
      const target = event.target instanceof Node ? event.target : null

      if (target && !containerRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        setOpen(false)
      }
    }
    // A fixed popover does not follow the page, so moving the page closes it instead of leaving it misplaced.
    const onMove = (): void => setOpen(false)

    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onPointer)
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)

    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onPointer)
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [open, heading])

  useEffect(() => {
    if (open && heading !== undefined) {
      closeRef.current?.focus()
    }
  }, [open, heading])

  const openPopover = (): void => {
    const rect = triggerRef.current?.getBoundingClientRect()

    if (!sheet && rect) {
      // Right edge on the trigger's right edge, kept inside the viewport on both sides.
      const left = Math.min(
        Math.max(EDGE, rect.right - SETTINGS_POPOVER_WIDTH),
        window.innerWidth - SETTINGS_POPOVER_WIDTH - EDGE
      )

      setAnchor({ top: rect.bottom + GAP, left })
    }
    setOpen(true)
  }

  // Once the popover is measurable, open it above the trigger when it would run past the bottom of the viewport.
  useLayoutEffect(() => {
    const trigger = triggerRef.current?.getBoundingClientRect()
    const height = popoverRef.current?.offsetHeight ?? 0

    if (!open || sheet || !trigger || height === 0) {
      return
    }

    const below = trigger.bottom + GAP
    const above = trigger.top - GAP - height
    const flip = below + height > window.innerHeight - EDGE && above >= EDGE
    const top = flip ? above : below

    setAnchor((current) => (current?.top === top ? current : { top, left: current?.left ?? EDGE }))
  }, [open, sheet])

  const popover = (
    <div
      ref={popoverRef}
      className={sheet ? 'help-popover help-popover-sheet' : 'help-popover'}
      style={
        sheet || anchor === null
          ? undefined
          : { position: 'fixed', top: `${anchor.top}px`, left: `${anchor.left}px`, right: 'auto' }
      }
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
  )

  return (
    <div className="help" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClassName}
        aria-label={triggerLabel}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => (open ? dismiss() : openPopover())}
      >
        {triggerContent}
      </button>
      {/* The Settings popover is rendered in the body: an overflow box (a scrolling list) would clip it. */}
      {sheet ? popover : createPortal(popover, document.body)}
    </div>
  )
}
