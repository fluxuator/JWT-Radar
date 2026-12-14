/**
 * Clipboard access for the service worker. Offscreen documents cannot use navigator.clipboard without focus,
 * so this uses execCommand, which works with the clipboardRead and clipboardWrite permissions.
 * Only the messages below are handled. The clipboard text is returned to the caller and never logged.
 */

type OffscreenRequest = { op: 'read' } | { op: 'write'; text: string }

function scratchField(value: string): HTMLTextAreaElement {
  const field = document.createElement('textarea')

  field.value = value
  document.body.append(field)
  field.focus()
  field.select()

  return field
}

function read(): { ok: boolean; value: string } {
  const field = scratchField('')
  // execCommand is the only clipboard read available in an offscreen document. Its replacement needs a focused page.
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const ok = document.execCommand('paste')
  const value = field.value

  field.remove()

  return { ok, value }
}

function write(text: string): { ok: boolean } {
  const field = scratchField(text)
  // execCommand is the only clipboard write available in an offscreen document. Its replacement needs a focused page.
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  const ok = document.execCommand('copy')

  field.remove()

  return { ok }
}

/** The only callers are the service worker's clipboard requests. Content scripts and pages reach this document too. */
function isServiceWorkerRequest(sender: chrome.runtime.MessageSender): boolean {
  return sender.id === chrome.runtime.id && sender.tab === undefined
}

function isOffscreenRequest(value: unknown): value is OffscreenRequest {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const { op, text } = value as { op?: unknown; text?: unknown }

  return op === 'read' || (op === 'write' && typeof text === 'string')
}

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  // Any other message is left alone: answering it here would race the service worker's own reply and could
  // overwrite the clipboard with an empty string.
  if (!isServiceWorkerRequest(sender) || !isOffscreenRequest(message)) {
    return false
  }
  sendResponse(message.op === 'read' ? read() : write(message.text))

  return false
})
