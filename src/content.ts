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
  const area = document.createElement('textarea')
  area.value = text
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.append(area)
  area.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
  }
}

// The background injects this file before every request; listen once per page.
if (!window.stratalmClipper) {
  window.stratalmClipper = true
  browser.runtime.onMessage.addListener((message: unknown) => {
    const request = message as ContentRequest
    if (request.type === 'probe') return Promise.resolve(probe(document, location.href))
    if (request.type === 'extract') return Promise.resolve(extract(document, location.href, request.kind))
    if (request.type === 'copy') return copy(request.text)
    return undefined
  })
}
