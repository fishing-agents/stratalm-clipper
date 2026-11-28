import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContentRequest } from './lib/messages'

const listeners = vi.hoisted(() => [] as ((message: unknown) => Promise<unknown> | undefined)[])
vi.mock('webextension-polyfill', () => ({
  default: { runtime: { onMessage: { addListener: (listener: (typeof listeners)[number]) => listeners.push(listener) } } },
}))

const send = (request: ContentRequest): Promise<unknown> | undefined => listeners[0]!(request)

describe('the content script', () => {
  beforeAll(async () => {
    // Loaded dynamically, twice, as the background injects the file before every request
    await import('./content')
    vi.resetModules()
    await import('./content')
  })
  beforeEach(() => {
    document.documentElement.innerHTML =
      '<head><title>Tide Pools</title></head><body><article><p id="p">Tide pools hold small creatures between the tides.</p></article><input id="i"></body>'
    document.getSelection()!.removeAllRanges()
  })

  it('listens once however often it is injected', () => {
    expect(listeners).toHaveLength(1)
  })

  it('answers probe and extract', async () => {
    await expect(send({ type: 'probe' })).resolves.toEqual({ title: 'Tide Pools', hasSelection: false })
    await expect(send({ type: 'extract', kind: 'article' })).resolves.toMatchObject({
      url: location.href,
      markdown: 'Tide pools hold small creatures between the tides.',
    })
  })

  it('an extraction that fails answers its message as { error }', async () => {
    await expect(send({ type: 'extract', kind: 'selection' })).resolves.toEqual({ error: 'Nothing to clip on this page' })
  })

  it('copy that fails gives false and leaves the selection as it was', async () => {
    const range = document.createRange()
    range.selectNodeContents(document.getElementById('p')!)
    document.getSelection()!.addRange(range)
    await expect(send({ type: 'copy', text: 'note' })).resolves.toBe(false)
    expect(document.getSelection()!.toString()).toBe('Tide pools hold small creatures between the tides.')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it("copy gives the focus back, with the field's own selection", async () => {
    const input = document.getElementById('i') as HTMLInputElement
    input.value = 'hello world'
    input.focus()
    input.setSelectionRange(2, 7, 'backward')
    await send({ type: 'copy', text: 'note' })
    expect(document.activeElement).toBe(input)
    expect([input.selectionStart, input.selectionEnd, input.selectionDirection]).toEqual([2, 7, 'backward'])
  })

  it('copy on a page without a body gives false', async () => {
    document.body.remove()
    await expect(send({ type: 'copy', text: 'note' })).resolves.toBe(false)
  })
})
