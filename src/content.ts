import browser from 'webextension-polyfill'
import { extract, probe } from './content/extract'
import type { ContentRequest } from './lib/messages'

declare global {
  interface Window {
    stratalmClipper?: true
  }
}

// Adapted from obsidian-clipper src/utils/clipboard-utils.ts (copyToClipboard).
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // not focused or not allowed: try the older command, which clipboardWrite permits
  }
  // The textarea takes the selection and the focus: give both back to the user afterwards, a text field's own selection
  // included, without scrolling.
  const selection = document.getSelection()
  const ranges = Array.from({ length: selection?.rangeCount ?? 0 }, (_, i) => selection!.getRangeAt(i).cloneRange())
  const focused = document.activeElement as HTMLElement | null
  const field = focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement ? focused : null
  const [start, end, direction] = field ? [field.selectionStart, field.selectionEnd, field.selectionDirection] : []
  const area = document.createElement('textarea')
  try {
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area) // throws on a page without a body
    area.select()
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
    // the ranges first: removeAllRanges() after focus() would take the selection out of the field
    selection?.removeAllRanges()
    for (const range of ranges) selection?.addRange(range)
    focused?.focus?.({ preventScroll: true })
    if (field && start != null && end != null) field.setSelectionRange(start, end, direction ?? undefined)
  }
}

// The background injects this file before every request; listen once per page.
if (!window.stratalmClipper) {
  window.stratalmClipper = true
  browser.runtime.onMessage.addListener((message: unknown) => {
    const request = message as ContentRequest
    // A failure answers { error } instead of rejecting: Chrome's native `browser` (148+) would hand the background
    // "Uncaught Error: …" rather than the message.
    const answer = async (work: () => unknown): Promise<unknown> => {
      try {
        return work()
      } catch (e) {
        return { error: e instanceof Error ? e.message : String(e) }
      }
    }
    if (request.type === 'probe') return answer(() => probe(document, location.href))
    if (request.type === 'extract') return answer(() => extract(document, location.href, request.kind))
    if (request.type === 'copy') return copy(request.text)
    return undefined
  })
}
