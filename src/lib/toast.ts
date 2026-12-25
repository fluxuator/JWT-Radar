import { IconTheme } from '@fluxuator/plugwright/lib'

/**
 * On-page toast for Quick Copy. Pure data and colours here, so the rules are testable. The DOM is built by
 * showToastInPage in background/copy.ts. Colours follow the design tokens in ui/theme.css.
 */

export const TOAST_DURATION_MS = 2500

export type ToastTone = 'success' | 'error' | 'info'

export interface ToastPalette {
  background: string
  border: string
  text: string
  muted: string
  success: string
  error: string
  info: string
  track: string
}

const LIGHT: ToastPalette = {
  background: '#ffffff',
  border: '#e4e4e7',
  text: '#18181b',
  muted: '#62626c',
  success: '#15803d',
  error: '#b91c1c',
  info: '#0e7490',
  track: '#e4e4e7',
}

const DARK: ToastPalette = {
  background: '#232327',
  border: '#3f3f46',
  text: '#fafafa',
  muted: '#b0b0ba',
  success: '#4ade80',
  error: '#f87171',
  info: '#22d3ee',
  track: '#3f3f46',
}

export function toastPalette(theme: IconTheme): ToastPalette {
  return theme === 'dark' ? DARK : LIGHT
}

/** Everything the page needs to draw the toast. Plain values only, because they cross into the page. */
export interface ToastView {
  tone: ToastTone
  message: string
  /** Optional second line. Used for the auto-clear delay, never for token content. */
  detail: string | null
  palette: ToastPalette
  durationMs: number
}

export function toastView(input: {
  tone: ToastTone
  message: string
  autoClearSeconds: number | null
  theme: IconTheme
}): ToastView {
  return {
    tone: input.tone,
    message: input.message,
    detail: input.autoClearSeconds === null ? null : `Auto-clear in ${input.autoClearSeconds} seconds`,
    palette: toastPalette(input.theme),
    durationMs: TOAST_DURATION_MS,
  }
}
