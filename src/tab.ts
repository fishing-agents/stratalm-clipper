import browser from 'webextension-polyfill'
import type { ClipDeps } from './lib/clip'
import type { ContentRequest, Extracted } from './lib/messages'

export async function activeTabId(): Promise<number> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) throw new Error('No active tab found')
  return tab.id
}

export async function ask<T>(tabId: number, request: ContentRequest, frameId = 0): Promise<T> {
  await browser.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: ['content.js'] })
  const answer: unknown = await browser.tabs.sendMessage(tabId, request, { frameId })
  // The content script answers a failure with { error } (see content.ts).
  if (typeof answer === 'object' && answer !== null && 'error' in answer) throw new Error(String(answer.error))
  return answer as T
}

// obsidian-clipper's openObsidianUrl (src/utils/obsidian-url.ts), adapted: the current tab
// opens the link and the browser hands it to the operating system.
export async function openLink(tabId: number, link: string): Promise<void> {
  if (__TEST_BUILD__) {
    await browser.storage.local.set({ lastLink: link })
    return
  }
  await browser.tabs.update(tabId, { url: link })
}

export const copyInTab =
  (tabId: number) =>
  (text: string): Promise<boolean> =>
    ask<boolean>(tabId, { type: 'copy', text })

export function tabDeps(tabId: number, copy: (text: string) => Promise<boolean>, frameId = 0): ClipDeps {
  return {
    extract: (kind) => ask<Extracted>(tabId, { type: 'extract', kind }, frameId),
    copy,
    open: (link) => openLink(tabId, link),
    now: () => (__CLIP_NOW__ ? new Date(__CLIP_NOW__) : new Date()),
  }
}
