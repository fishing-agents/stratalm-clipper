import { beforeEach, describe, expect, it, vi } from 'vitest'
import './background'

const api = vi.hoisted(() => ({
  clip: vi.fn(),
  menuClicked: undefined as undefined | ((info: object, tab: object) => void),
  onUpdated: vi.fn(),
  executeScript: vi.fn(),
  setBadgeText: vi.fn(),
  setTitle: vi.fn(),
}))
vi.mock('./lib/clip', () => ({ clip: api.clip }))
vi.mock('./settings', () => ({ loadSettings: async () => ({}) }))
vi.mock('webextension-polyfill', () => ({
  default: {
    runtime: { onInstalled: { addListener: vi.fn() }, getManifest: () => ({ action: { default_title: 'Clip to StrataLM' } }) },
    contextMenus: { onClicked: { addListener: (f: typeof api.menuClicked) => (api.menuClicked = f) } },
    commands: { onCommand: { addListener: vi.fn() } },
    tabs: { onUpdated: { addListener: api.onUpdated }, update: vi.fn() },
    scripting: { executeScript: api.executeScript },
    action: { setBadgeText: api.setBadgeText, setTitle: api.setTitle },
  },
}))

const cleared = () => {
  expect(api.setBadgeText).toHaveBeenLastCalledWith({ tabId: 1, text: '' })
  expect(api.setTitle).toHaveBeenLastCalledWith({ tabId: 1, title: 'Clip to StrataLM' })
}

describe('the ! badge of a failed quiet clip', () => {
  beforeEach(async () => {
    for (const f of [api.clip, api.executeScript, api.setBadgeText, api.setTitle]) f.mockReset()
    api.executeScript.mockRejectedValue(new Error('Cannot access a chrome:// URL'))
    api.clip.mockRejectedValue(new Error('Nothing to clip on this page'))
    api.menuClicked!({ menuItemId: 'clip-page' }, { id: 1 })
    await vi.waitFor(() => expect(api.setTitle).toHaveBeenLastCalledWith({ tabId: 1, title: 'Nothing to clip on this page' }))
    expect(api.setBadgeText).toHaveBeenLastCalledWith({ tabId: 1, text: '!' })
  })

  it('clears on the next successful clip of that tab', async () => {
    api.clip.mockImplementation(async (deps: { open(link: string): Promise<void> }) => deps.open('stratalm://new'))
    api.menuClicked!({ menuItemId: 'clip-page' }, { id: 1 })
    await vi.waitFor(cleared)
  })

  it('is set on that tab alone, which the browser resets when the tab navigates: no page-load listener', () => {
    expect(api.onUpdated).not.toHaveBeenCalled()
  })
})
