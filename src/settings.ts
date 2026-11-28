import browser from 'webextension-polyfill'

// A type alias, not an interface, so that storage.sync.get accepts it as its defaults.
export type Settings = {
  folder: string
  openApp: boolean
  vault: string
}

export const DEFAULT_SETTINGS: Settings = { folder: 'Clippings', openApp: true, vault: '' }

export async function loadSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await browser.storage.sync.get(DEFAULT_SETTINGS)) } as Settings
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await browser.storage.sync.set(patch)
}
