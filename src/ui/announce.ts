/**
 * Screen-reader announcements for clipboard results and other short status changes. The region is visually hidden,
 * so announcing never moves the layout.
 */

const REGION_ID = 'jwt-radar-live'

function region(): HTMLElement {
  const existing = document.getElementById(REGION_ID)

  if (existing) {
    return existing
  }

  const node = document.createElement('div')

  node.id = REGION_ID
  node.className = 'sr-only'
  node.setAttribute('role', 'status')
  node.setAttribute('aria-live', 'polite')
  node.setAttribute('aria-atomic', 'true')
  document.body.append(node)

  return node
}

// Create the region as soon as the page loads. Screen readers track a live region that already exists; one inserted
// together with its first message is often missed.
const body = document.body as HTMLElement | null

if (body) {
  region()
} else {
  document.addEventListener('DOMContentLoaded', region, { once: true })
}

/** Replaces the message so a repeated result is announced again. */
export function announce(message: string): void {
  const node = region()

  node.textContent = ''
  // Setting the text in a later task makes assistive tech notice a repeated identical message.
  setTimeout(() => {
    node.textContent = message
  }, 50)
}
