export type Target = 'chromium' | 'firefox'

export function manifest(target: Target, version: string, test = false): Record<string, unknown> {
  const m: Record<string, unknown> = {
    manifest_version: 3,
    name: 'StrataLM Clipper',
    version,
    description: 'Clip web pages into your StrataLM vault.',
    permissions: ['activeTab', 'scripting', 'storage', 'contextMenus', 'clipboardWrite'],
    action: { default_title: 'Clip to StrataLM', default_popup: 'popup.html' },
    options_ui: { page: 'options.html', open_in_tab: false },
    commands: { clip: { suggested_key: { default: 'Alt+Shift+S' }, description: 'Clip the page or the selection to StrataLM' } },
    background: target === 'chromium' ? { service_worker: 'background.js' } : { scripts: ['background.js'] },
  }
  // data_collection_permissions: AMO requires it; the extension sends nothing anywhere but the local StrataLM app.
  if (target === 'firefox') {
    m.browser_specific_settings = {
      gecko: { id: 'clipper@stratalm.app', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } },
    }
  } else {
    // Chromium before 141 on Windows drops every link over 2,046 characters, and a clip rides in the link.
    m.minimum_chrome_version = '141'
  }
  if (test) m.host_permissions = ['http://127.0.0.1/*']
  return m
}
