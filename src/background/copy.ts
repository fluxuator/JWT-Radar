import { ToastView } from '../lib/toast'

/**
 * Writes text to the clipboard from inside the tab's page. Offscreen documents never have focus,
 * so the clipboard API refuses them (see the spike result). The function is injected into the page
 * only for tabs on sites the user allowed, so the site's host permission covers it. The text is never logged.
 */
export async function copyTextToTab(tabId: number, text: string): Promise<boolean> {
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId },
      func: writeClipboardInPage,
      args: [text],
    })

    return (injection as chrome.scripting.InjectionResult<boolean> | undefined)?.result === true
  } catch {
    return false
  }
}

// Runs inside the page, injected by copyTextToTab. Exported for specs only.
export function writeClipboardInPage(text: string): Promise<boolean> {
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => {
      const field = document.createElement('textarea')

      field.value = text
      field.setAttribute('readonly', '')
      field.style.position = 'fixed'
      field.style.opacity = '0'
      document.body.appendChild(field)
      field.select()

      // execCommand is the fallback when the async clipboard API refuses. A page has no other synchronous copy.
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      const copied = document.execCommand('copy')

      field.remove()

      return copied
    }
  )
}

/**
 * Shows the Quick Copy toast inside the tab's page. Shadow DOM keeps the page's styles out, and constructed
 * stylesheets are used so a strict page CSP cannot block them. Returns false when the page cannot take the toast,
 * and the toolbar icon still shows the result. Only called for authorized tabs. The text is fixed, never token content.
 */
export async function showToastInTab(tabId: number, view: ToastView): Promise<boolean> {
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId },
      func: showToastInPage,
      args: [view],
    })

    return (injection as chrome.scripting.InjectionResult<boolean> | undefined)?.result === true
  } catch {
    return false
  }
}

// Runs inside the page. It must not reference anything outside its own body: Chrome serialises the function.
// Exported for specs only.
export function showToastInPage(view: ToastView): boolean {
  const HOST_ID = 'jwt-radar-toast-host'
  const root = document.documentElement as HTMLElement | null

  if (!root || typeof root.attachShadow !== 'function' || typeof CSSStyleSheet !== 'function') {
    return false
  }

  const palette = view.palette
  const accent = view.tone === 'success' ? palette.success : view.tone === 'error' ? palette.error : palette.info
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const motion = reduceMotion
    ? ''
    : `
    .toast { animation: enter 180ms ease-out both; }
    .fill { animation: drain var(--jr-duration) linear forwards; }
    @keyframes enter { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
    @keyframes drain { from { transform: scaleX(1); } to { transform: scaleX(0); } }`
  const css = `
    .toast {
      box-sizing: border-box; position: relative; overflow: hidden; display: flex; align-items: center; gap: 10px;
      width: 280px; padding: 10px 12px 12px; border: 1px solid ${palette.border}; border-radius: 12px;
      background: ${palette.background}; color: ${palette.text}; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
      font: 13px/1.35 system-ui, -apple-system, 'Segoe UI', sans-serif;
    }
    .icon { width: 20px; height: 20px; flex: none; }
    .body { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .brand { font-size: 11px; color: ${palette.muted}; }
    .message { font-weight: 600; }
    .detail { font-size: 12px; color: ${palette.muted}; }
    .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: ${palette.track}; }
    .fill { display: block; width: 100%; height: 100%; background: ${accent}; transform-origin: left; }
    ${motion}`

  try {
    const sheet = new CSSStyleSheet()

    sheet.replaceSync(css)
    document.getElementById(HOST_ID)?.remove()

    const host = document.createElement('div')

    host.id = HOST_ID
    // Inline style by property only, so the page CSP does not matter. The toast never takes pointer events.
    host.style.position = 'fixed'
    host.style.top = '16px'
    host.style.right = '16px'
    host.style.zIndex = '2147483647'
    host.style.pointerEvents = 'none'

    const shadow = host.attachShadow({ mode: 'closed' })

    shadow.adoptedStyleSheets = [sheet]

    const SVG = 'http://www.w3.org/2000/svg'
    const icon = document.createElementNS(SVG, 'svg')

    icon.setAttribute('viewBox', '0 0 24 24')
    icon.setAttribute('class', 'icon')
    icon.setAttribute('fill', 'none')
    icon.setAttribute('stroke', accent)
    icon.setAttribute('stroke-width', '2')
    icon.setAttribute('stroke-linecap', 'round')
    icon.setAttribute('stroke-linejoin', 'round')
    icon.setAttribute('aria-hidden', 'true')

    const ring = document.createElementNS(SVG, 'circle')

    ring.setAttribute('cx', '12')
    ring.setAttribute('cy', '12')
    ring.setAttribute('r', '10')
    icon.append(ring)

    const mark = document.createElementNS(SVG, 'path')

    mark.setAttribute(
      'd',
      view.tone === 'success'
        ? 'M7.5 12.5l3 3 6-6.5'
        : view.tone === 'error'
          ? 'M9 9l6 6M15 9l-6 6'
          : 'M12 11v5M12 8h.01'
    )
    icon.append(mark)

    const toast = document.createElement('div')

    toast.className = 'toast'
    toast.setAttribute('role', 'status')
    toast.setAttribute('aria-live', 'polite')
    toast.style.setProperty('--jr-duration', `${view.durationMs}ms`)

    const body = document.createElement('div')

    body.className = 'body'

    const brand = document.createElement('div')

    brand.className = 'brand'
    brand.textContent = 'JWT Radar'

    const message = document.createElement('div')

    message.className = 'message'
    message.textContent = view.message
    body.append(brand, message)

    if (view.detail !== null) {
      const detail = document.createElement('div')

      detail.className = 'detail'
      detail.textContent = view.detail
      body.append(detail)
    }

    toast.append(icon, body)

    if (!reduceMotion) {
      const bar = document.createElement('div')
      const fill = document.createElement('span')

      bar.className = 'bar'
      fill.className = 'fill'
      bar.append(fill)
      toast.append(bar)
    }

    shadow.append(toast)
    root.append(host)
    setTimeout(() => host.remove(), view.durationMs)

    return true
  } catch {
    return false
  }
}
