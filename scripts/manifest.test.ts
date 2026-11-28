import { describe, expect, it, test } from 'vitest'
import { manifest } from './manifest'

describe('manifest', () => {
  it('both targets: MV3, the five permissions, no host permissions, the popup, options and the Alt+Shift+S command', () => {
    for (const target of ['chromium', 'firefox'] as const) {
      const m = manifest(target, '1.2.3')
      expect(m).toMatchObject({
        manifest_version: 3,
        version: '1.2.3',
        permissions: ['activeTab', 'scripting', 'storage', 'contextMenus', 'clipboardWrite'],
        action: { default_popup: 'popup.html' },
        options_ui: { page: 'options.html' },
        commands: { clip: { suggested_key: { default: 'Alt+Shift+S' } } },
      })
      expect(m).not.toHaveProperty('host_permissions')
    }
  })
  it('chromium runs a service worker; firefox runs a background script and has browser_specific_settings', () => {
    expect(manifest('chromium', '1.0.0').background).toEqual({ service_worker: 'background.js' })
    expect(manifest('chromium', '1.0.0')).not.toHaveProperty('browser_specific_settings')
    expect(manifest('firefox', '1.0.0').background).toEqual({ scripts: ['background.js'] })
    expect(manifest('firefox', '1.0.0').browser_specific_settings).toEqual({ gecko: { id: 'clipper@stratalm.app', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } } })
  })
  it('chromium needs Chrome 141, whose Windows build no longer drops links over 2,046 characters', () => {
    expect(manifest('chromium', '1.0.0').minimum_chrome_version).toBe('141')
    expect(manifest('firefox', '1.0.0')).not.toHaveProperty('minimum_chrome_version')
  })
  it('the test build may read the local fixture server', () => {
    expect(manifest('chromium', '1.0.0', true).host_permissions).toEqual(['http://127.0.0.1/*'])
  })
})

test('the Firefox manifest declares to AMO that no data is collected', () => {
  const gecko = (manifest('firefox', '0.1.0').browser_specific_settings as { gecko: Record<string, unknown> }).gecko
  expect(gecko.data_collection_permissions).toEqual({ required: ['none'] })
})
