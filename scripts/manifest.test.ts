import { expect, test } from 'vitest'
import { manifest } from './manifest.ts'

test('the Firefox manifest declares to AMO that no data is collected', () => {
  const gecko = (manifest('firefox', '0.1.0').browser_specific_settings as { gecko: Record<string, unknown> }).gecko
  expect(gecko.data_collection_permissions).toEqual({ required: ['none'] })
})

test('no build asks for host permissions but the test build', () => {
  expect(manifest('chromium', '0.1.0').host_permissions).toBeUndefined()
  expect(manifest('firefox', '0.1.0').host_permissions).toBeUndefined()
})
