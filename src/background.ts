import browser from 'webextension-polyfill'
import { clip, type ClipRequest } from './lib/clip'
import type { Probe } from './lib/messages'
import type { ClipKind } from './lib/note'
import { loadSettings } from './settings'
import { activeTabId, ask, copyInTab, tabDeps } from './tab'

async function clipTab(tabId: number, request: ClipRequest): Promise<string> {
  return clip(tabDeps(tabId, copyInTab(tabId)), await loadSettings(), request)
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

async function clipQuietly(tabId: number, kind?: ClipKind): Promise<void> {
  try {
    const chosen = kind ?? ((await ask<Probe>(tabId, { type: 'probe' })).hasSelection ? 'selection' : 'article')
    await clipTab(tabId, { kind: chosen })
  } catch (error) {
    await report(tabId, error)
  }
}

browser.runtime.onInstalled.addListener(() => {
  browser.contextMenus.create({ id: 'clip-page', title: 'Clip page to StrataLM', contexts: ['page'] })
  browser.contextMenus.create({ id: 'clip-selection', title: 'Clip selection to StrataLM', contexts: ['selection'] })
})

browser.contextMenus.onClicked.addListener((info, tab) => {
  if (tab?.id !== undefined) void clipQuietly(tab.id, info.menuItemId === 'clip-selection' ? 'selection' : 'article')
})

browser.commands.onCommand.addListener(async (command) => {
  if (command === 'clip') await clipQuietly(await activeTabId())
})

if (__TEST_BUILD__) {
  Object.assign(globalThis, { clipActiveTab: async (request: ClipRequest) => clipTab(await activeTabId(), request) })
}
