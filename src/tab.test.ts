import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ask, tabDeps } from './tab'

const api = vi.hoisted(() => ({
  executeScript: vi.fn(),
  sendMessage: vi.fn(),
}))
vi.mock('webextension-polyfill', () => ({
  default: { scripting: { executeScript: api.executeScript }, tabs: { sendMessage: api.sendMessage } },
}))

const page = { title: '', url: 'http://a.example/frame', author: '', published: '', markdown: 'Body.' }

describe('ask', () => {
  beforeEach(() => {
    api.executeScript.mockReset().mockResolvedValue([])
    api.sendMessage.mockReset()
  })

  it("throws the content script's { error } answer as its message", async () => {
    api.sendMessage.mockResolvedValue({ error: 'Nothing to clip on this page' })
    await expect(ask(1, { type: 'probe' })).rejects.toThrow(new Error('Nothing to clip on this page'))
  })

  it("drops Chrome 148+'s \"Uncaught Error: \" prefix from a rejection", async () => {
    api.sendMessage.mockRejectedValue(new Error('Uncaught Error: Nothing to clip on this page'))
    await expect(ask(1, { type: 'probe' })).rejects.toThrow(new Error('Nothing to clip on this page'))
  })

  it('a frame the extension cannot script gives its own message', async () => {
    api.executeScript.mockRejectedValue(new Error('Cannot access contents of the page.'))
    await expect(ask(1, { type: 'probe' }, 7)).rejects.toThrow(new Error('StrataLM cannot read this frame'))
    expect(api.sendMessage).not.toHaveBeenCalled()
  })

  it("the top frame's refusal keeps the browser's text", async () => {
    api.executeScript.mockRejectedValue(new Error('Cannot access a chrome:// URL'))
    await expect(ask(1, { type: 'probe' })).rejects.toThrow(new Error('Cannot access a chrome:// URL'))
  })
})

describe('tabDeps', () => {
  beforeEach(() => {
    api.executeScript.mockReset().mockResolvedValue([])
    api.sendMessage.mockReset()
  })

  it("a frame without a title takes the top page's title", async () => {
    api.sendMessage.mockImplementation(async (_tab: number, request: { type: string }, options: { frameId: number }) =>
      request.type === 'probe' && options.frameId === 0 ? { title: 'Outer', hasSelection: false } : page,
    )
    await expect(tabDeps(1, async () => true, 7).extract('selection')).resolves.toEqual({ ...page, title: 'Outer' })
  })

  it("a frame's own title stays", async () => {
    api.sendMessage.mockResolvedValue({ ...page, title: 'Inner' })
    await expect(tabDeps(1, async () => true, 7).extract('selection')).resolves.toMatchObject({ title: 'Inner' })
    expect(api.sendMessage).toHaveBeenCalledTimes(1)
  })
})
