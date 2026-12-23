/**
 * Geometry rules for rendered UI. Each rule reads the boxes the browser actually drew and returns the problems it
 * found, naming the element, so a failing test says what is wrong and where. Rules only read the DOM.
 */

export interface Problem {
  element: string
  rule: string
  detail: string
}

/** Values of overflow that cut content at the padding box. */
const CLIPPING = new Set(['hidden', 'clip', 'auto', 'scroll'])
/** Half a pixel of tolerance for sub-pixel layout. */
const EPSILON = 0.5

export function describeElement(el: Element): string {
  const id = el.id ? `#${el.id}` : ''
  const classes = el.getAttribute('class')?.trim().split(/\s+/).filter(Boolean).join('.') ?? ''

  return `${el.tagName.toLowerCase()}${id}${classes ? `.${classes}` : ''}`
}

/** The box a focus outline paints: the border box grown by its width and offset. Null when there is no outline. */
export function outlineBox(el: Element): DOMRect | null {
  const style = getComputedStyle(el)
  const width = parseFloat(style.outlineWidth)

  if (style.outlineStyle === 'none' || !(width > 0)) {
    return null
  }

  const grow = width + (parseFloat(style.outlineOffset) || 0)
  const rect = el.getBoundingClientRect()

  return new DOMRect(rect.left - grow, rect.top - grow, rect.width + grow * 2, rect.height + grow * 2)
}

/** Every ancestor that clips its content, with the box it clips to (its padding box, without scrollbars). */
export function clippingAncestors(el: Element): { element: Element; box: DOMRect }[] {
  const found: { element: Element; box: DOMRect }[] = []

  for (let node = el.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node)

    if (CLIPPING.has(style.overflowX) || CLIPPING.has(style.overflowY)) {
      const rect = node.getBoundingClientRect()

      found.push({
        element: node,
        box: new DOMRect(rect.left + node.clientLeft, rect.top + node.clientTop, node.clientWidth, node.clientHeight),
      })
    }
  }

  return found
}

function insideBox(inner: DOMRect, outer: DOMRect): boolean {
  return (
    inner.left >= outer.left - EPSILON &&
    inner.top >= outer.top - EPSILON &&
    inner.right <= outer.right + EPSILON &&
    inner.bottom <= outer.bottom + EPSILON
  )
}

/** A focused element's outline must not be cut by any clipping ancestor. */
export function outlineNotClipped(el: Element): Problem[] {
  const outline = outlineBox(el)

  if (outline === null) {
    return []
  }

  const cut = clippingAncestors(el).find(({ box }) => !insideBox(outline, box))

  return cut
    ? [
        {
          element: describeElement(el),
          rule: 'outline-not-clipped',
          detail: `focus outline cut by ${describeElement(cut.element)}`,
        },
      ]
    : []
}

/** An element that must be readable (a popover, a dialog) must sit inside the viewport and inside every clipper. */
export function fullyVisible(el: Element): Problem[] {
  const rect = el.getBoundingClientRect()
  const viewport = new DOMRect(0, 0, window.innerWidth, window.innerHeight)
  const problems: Problem[] = []

  if (!insideBox(rect, viewport)) {
    problems.push({
      element: describeElement(el),
      rule: 'fully-visible',
      detail: 'outside the viewport',
    })
  }
  for (const { element, box } of clippingAncestors(el)) {
    if (!insideBox(rect, box)) {
      problems.push({
        element: describeElement(el),
        rule: 'fully-visible',
        detail: `cut by ${describeElement(element)}`,
      })
      break
    }
  }

  return problems
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

/**
 * Focuses each focusable control under `root` and checks its outline. Focus is put back where it was. Only controls
 * whose focus is visible (the browser draws the outline) are checked.
 */
export function focusOutlinesWithin(root: Element): Problem[] {
  const previous = document.activeElement
  const problems: Problem[] = []

  for (const el of root.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    el.focus()
    if (el.matches(':focus-visible')) {
      problems.push(...outlineNotClipped(el))
    }
  }
  if (previous instanceof HTMLElement) {
    previous.focus()
  }

  return problems
}
