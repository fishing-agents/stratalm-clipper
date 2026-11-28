import browser from 'webextension-polyfill'
import type { ClipDeps } from './lib/clip'
import type { ContentRequest, Extracted, Probe } from './lib/messages'

export async function activeTabId(): Promise<number> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) throw new Error('No active tab found')
  return tab.id
}

export async function ask<T>(tabId: number, request: ContentRequest, frameId = 0): Promise<T> {
  try {
    await browser.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: ['content.js'] })
  } catch (error) {
    // A frame of another origin than the tab: activeTab does not reach it.
    if (frameId !== 0) throw new Error('StrataLM cannot read this frame')
    throw error
  }
  let answer: unknown
  try {
    answer = await browser.tabs.sendMessage(tabId, request, { frameId })
  } catch (error) {
    // Chrome 148+'s native `browser` hands on a content script's throw as "Uncaught Error: <message>".
    if (error instanceof Error) throw new Error(error.message.replace(/^Uncaught \w*Error: /, ''))
    throw error
  }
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
    extract: async (kind) => {
      const page = await ask<Extracted>(tabId, { type: 'extract', kind }, frameId)
      // Frames seldom have a title of their own: the tab's page names the clip then.
      if (frameId === 0 || page.title.trim()) return page
      return { ...page, title: (await ask<Probe>(tabId, { type: 'probe' })).title }
    },
    copy,
    open: async (link) => {
      await openLink(tabId, link)
      await clearBadge(tabId)
    },
    now: () => (__CLIP_NOW__ ? new Date(__CLIP_NOW__) : new Date()),
  }
}

/** Takes back the `!` badge and error title a failed quiet clip left on the tab (background.ts's `report`). */
export async function clearBadge(tabId: number): Promise<void> {
  await browser.action.setBadgeText({ tabId, text: '' })
  await browser.action.setTitle({ tabId, title: browser.runtime.getManifest().action?.default_title ?? '' })
}
