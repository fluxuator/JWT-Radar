/** Writes text to the clipboard from an extension page. Resolves false when the browser refuses the write. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)

    return true
  } catch {
    return false
  }
}
