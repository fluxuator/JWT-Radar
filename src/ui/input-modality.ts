/**
 * Records how the user last interacted, as `data-input` on the root element: `pointer` after a mouse, pen or touch
 * press, `keyboard` after a key press. The shared focus rule in theme.css draws no ring while it is `pointer`, so a
 * control that keeps focus after a click (a Copy button, the radar) never shows the keyboard ring. Any key press, such
 * as Tab, switches back at once, and focus itself is never moved or removed.
 */
export function trackInputModality(root: HTMLElement = document.documentElement): void {
  document.addEventListener('pointerdown', () => root.setAttribute('data-input', 'pointer'), true)
  document.addEventListener('keydown', () => root.setAttribute('data-input', 'keyboard'), true)
}
