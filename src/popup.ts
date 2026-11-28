import browser from 'webextension-polyfill'
import { clip } from './lib/clip'
import type { Probe } from './lib/messages'
import type { ClipKind } from './lib/note'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings'
import { activeTabId, ask, copyInTab, tabDeps } from './tab'

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T
const title = byId<HTMLInputElement>('title')
const folder = byId<HTMLInputElement>('folder')
const button = byId<HTMLButtonElement>('clip')
const error = byId<HTMLParagraphElement>('error')

const fail = (e: unknown): void => {
  error.textContent = e instanceof Error ? e.message : String(e)
}

// Adapted from obsidian-clipper's copyToClipboard (src/utils/clipboard-utils.ts): the popup has the focus, the page does not.
async function copyHere(tabId: number, text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return copyInTab(tabId)(text)
  }
}

async function init(): Promise<void> {
  const settings = await loadSettings()
  folder.value = settings.folder
  const tabId = await activeTabId()
  const page = await ask<Probe>(tabId, { type: 'probe' })
  title.value = page.title
  if (page.hasSelection) {
    byId('selection-choice').hidden = false
    byId<HTMLInputElement>('selection').checked = true
  }
  button.addEventListener('click', async () => {
    button.disabled = true
    error.textContent = ''
    try {
      const kind = document.querySelector<HTMLInputElement>('input[name="kind"]:checked')!.value as ClipKind
      const chosen = folder.value.trim() || DEFAULT_SETTINGS.folder
      await saveSettings({ folder: chosen })
      await clip(tabDeps(tabId, (text) => copyHere(tabId, text)), await loadSettings(), { kind, title: title.value, folder: chosen })
      window.close()
    } catch (e) {
      fail(e)
      button.disabled = false
    }
  })
}

byId('options').addEventListener('click', (event) => {
  event.preventDefault()
  void browser.runtime.openOptionsPage()
})

init().catch((e) => {
  fail(e)
  button.disabled = true
})
