/**
 * Scroll-edge fades for a scrollable list inside a `.scroll-frame`. The CSS draws the fades. This only sets the
 * data-fade-top and data-fade-bottom attributes on the frame while cards are hidden on that side.
 */
export function syncScrollEdges(list: HTMLElement): void {
  const frame = list.parentElement

  if (!frame) {
    return
  }

  // One pixel of tolerance: fractional scroll offsets must not leave a fade showing at the very end.
  const overflowsAbove = list.scrollTop > 1
  const overflowsBelow = list.scrollTop + list.clientHeight < list.scrollHeight - 1

  frame.toggleAttribute('data-fade-top', overflowsAbove)
  frame.toggleAttribute('data-fade-bottom', overflowsBelow)
}
