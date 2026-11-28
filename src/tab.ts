import browser from 'webextension-polyfill'
import type { ClipDeps } from './lib/clip'
import type { ContentRequest, Extracted } from './lib/messages'

export async function activeTabId(): Promise<number> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) throw new Error('No active tab found')
  return tab.id
}

export async function ask<T>(tabId: number, request: ContentRequest): Promise<T> {
  await browser.scripting.executeScript({ target: { tabId }, files: ['content.js'] })
  return (await browser.tabs.sendMessage(tabId, request)) as T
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

export function tabDeps(tabId: number, copy: (text: string) => Promise<boolean>): ClipDeps {
  return {
    extract: (kind) => ask<Extracted>(tabId, { type: 'extract', kind }),
    copy,
    open: (link) => openLink(tabId, link),
    now: () => (__CLIP_NOW__ ? new Date(__CLIP_NOW__) : new Date()),
  }
}
