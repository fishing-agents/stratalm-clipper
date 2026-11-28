import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings'

const folder = document.getElementById('folder') as HTMLInputElement
const openApp = document.getElementById('open-app') as HTMLInputElement
const vault = document.getElementById('vault') as HTMLInputElement
const status = document.getElementById('status') as HTMLParagraphElement

async function save(): Promise<void> {
  await saveSettings({ folder: folder.value.trim() || DEFAULT_SETTINGS.folder, openApp: openApp.checked, vault: vault.value.trim() })
  status.textContent = 'Saved'
}

void loadSettings().then((settings) => {
  folder.value = settings.folder
  openApp.checked = settings.openApp
  vault.value = settings.vault
  for (const input of [folder, openApp, vault]) input.addEventListener('change', () => void save().catch((e) => (status.textContent = String(e))))
})
