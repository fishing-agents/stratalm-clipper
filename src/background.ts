import browser from 'webextension-polyfill'
import { clip, type ClipRequest } from './lib/clip'
import type { Probe } from './lib/messages'
import type { ClipKind } from './lib/note'
import { loadSettings } from './settings'
import { activeTabId, ask, clearBadge, copyInTab, tabDeps } from './tab'

async function clipTab(tabId: number, request: ClipRequest, frameId = 0): Promise<string> {
  return clip(tabDeps(tabId, copyInTab(tabId), frameId), await loadSettings(), request)
}

async function report(tabId: number, error: unknown): Promise<void> {
  const message = error instanceof Error ? error.message : String(error)
  try {
    await browser.scripting.executeScript({ target: { tabId }, func: (text: string) => alert(text), args: [message] })
  } catch {
    await browser.action.setBadgeText({ tabId, text: '!' })
    await browser.action.setTitle({ tabId, title: message })
  }
}

async function clipQuietly(tabId: number, kind?: ClipKind, frameId = 0): Promise<void> {
  try {
    const chosen = kind ?? ((await ask<Probe>(tabId, { type: 'probe' })).hasSelection ? 'selection' : 'article')
    await clipTab(tabId, { kind: chosen }, frameId)
  } catch (error) {
    await report(tabId, error)
  }
}

browser.runtime.onInstalled.addListener(() => {
  browser.contextMenus.create({ id: 'clip-page', title: 'Clip page to StrataLM', contexts: ['page'] })
  browser.contextMenus.create({ id: 'clip-selection', title: 'Clip selection to StrataLM', contexts: ['selection'] })
})

// A selection inside a frame is clipped from that frame (its own URL in refs); a frame the extension cannot script shows
// "StrataLM cannot read this frame".
async function clipFromMenu(info: browser.Menus.OnClickData, tab?: browser.Tabs.Tab): Promise<void> {
  if (tab?.id === undefined) return
  if (info.menuItemId === 'clip-selection') await clipQuietly(tab.id, 'selection', info.frameId ?? 0)
  else await clipQuietly(tab.id, 'article')
}

browser.contextMenus.onClicked.addListener((info, tab) => void clipFromMenu(info, tab))

browser.commands.onCommand.addListener(async (command) => {
  if (command === 'clip') await clipQuietly(await activeTabId())
})

// A new page in the tab ends a failed clip's `!` (a successful clip ends it in tabDeps' open).
browser.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === 'loading') void clearBadge(tabId)
})

if (__TEST_BUILD__) {
  Object.assign(globalThis, {
    clipActiveTab: async (request: ClipRequest) => clipTab(await activeTabId(), request),
    clipFromMenu,
  })
}
