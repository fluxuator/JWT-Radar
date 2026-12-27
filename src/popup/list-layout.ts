import styles from './token-list.module.scss'

/** How many cards the normal layout shows without scrolling. A list with more cards switches to the compact layout. */
export const COMPACT_MIN_ROWS = 3

/** The length of the layout change, in milliseconds. It matches `--duration-layout` in `theme.css`. */
export const LAYOUT_TRANSITION_MS = 250

/**
 * Whether the token list takes the space of the DevTools block and the large radar. The user asks for it by showing
 * the expired tokens. A long list asks for it too. Only counts decide, never a measured height, so the layout cannot
 * flip back and forth after it has changed the sizes it would measure.
 */
export function isCompactLayout(rowCount: number, expiredShown: boolean): boolean {
  return expiredShown || rowCount > COMPACT_MIN_ROWS
}

/** No motion means no wait: with reduced motion the layout changes at once. */
function layoutDelayMs(): number {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 0
    : LAYOUT_TRANSITION_MS
}

const HELD_CLASS = styles['is-held']

let releaseTimer: ReturnType<typeof setTimeout> | undefined

/**
 * Keeps the popup at its height. Called just before a layout change, it freezes the current height, so the space the
 * radar and the DevTools block free goes to the token list, cards that appear scroll inside it, and the website row
 * and the footer stay where they are.
 */
export function holdPopupHeight(): void {
  clearTimeout(releaseTimer)
  document.body.style.height = `${document.body.getBoundingClientRect().height}px`
  document.body.classList.add(HELD_CLASS)
}

/** Lets the popup size itself again once the layout change has ended. */
export function releasePopupHeight(afterMs = layoutDelayMs()): void {
  clearTimeout(releaseTimer)
  releaseTimer = setTimeout(() => {
    document.body.style.height = ''
    document.body.classList.remove(HELD_CLASS)
  }, afterMs)
}
