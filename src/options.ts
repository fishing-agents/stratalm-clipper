import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings'

const folder = document.getElementById('folder') as HTMLInputElement
const openApp = document.getElementById('open-app') as HTMLInputElement
const vault = document.getElementById('vault') as HTMLInputElement
const status = document.getElementById('status') as HTMLParagraphElement

let clearStatus = 0

async function save(): Promise<void> {
  // First, so that an earlier save's timer cannot wipe this one's error.
  clearTimeout(clearStatus)
  folder.value = folder.value.trim() || DEFAULT_SETTINGS.folder
  await saveSettings({ folder: folder.value, openApp: openApp.checked, vault: vault.value.trim() })
  status.textContent = 'Saved'
  clearStatus = window.setTimeout(() => (status.textContent = ''), 2000)
}

void loadSettings().then((settings) => {
  folder.value = settings.folder
  openApp.checked = settings.openApp
  vault.value = settings.vault
  for (const input of [folder, openApp, vault]) input.addEventListener('change', () => void save().catch((e) => (status.textContent = String(e))))
})
