import { describe, expect, it } from 'vitest'
import { clip, type ClipDeps } from './clip'
import { TOO_LONG } from './link'

const page = { title: 'Tide Pools', url: 'https://a.example/p#x', author: 'A', published: '', markdown: 'Body.' }
const settings = { folder: 'Clippings', openApp: true, vault: '' }
const CLIPPED = '&clipped=2026-11-28T10%3A15%3A00Z'

function deps(copied: boolean, markdown = page.markdown, title = page.title) {
  const calls = { copied: [] as string[], opened: [] as string[], kinds: [] as string[] }
  const d: ClipDeps = {
    extract: async (kind) => (calls.kinds.push(kind), { ...page, title, markdown }),
    copy: async (text) => (calls.copied.push(text), copied),
    open: async (link) => void calls.opened.push(link),
    now: () => new Date('2026-11-28T10:15:00Z'),
  }
  return { d, calls }
}

describe('clip', () => {
  it('copies the note, then opens the link with &clipboard and the note as content', async () => {
    const { d, calls } = deps(true)
    const link = await clip(d, settings, { kind: 'selection' })
    expect(calls.kinds).toEqual(['selection'])
    expect(calls.copied[0]).toContain('refs: ["https://a.example/p"]\n')
    expect(calls.copied[0]).toContain('\nclip: selection\n')
    expect(link).toBe(`stratalm://new?file=Clippings%2FTide%20Pools${CLIPPED}&clipboard&content=${encodeURIComponent(calls.copied[0]!)}`)
    expect(calls.opened).toEqual([link])
  })
  it('the edited title and folder win; openApp off sends silent; vault is passed', async () => {
    const { d } = deps(true)
    const link = await clip(d, { folder: 'X', openApp: false, vault: 'V' }, { kind: 'article', title: 'New: name', folder: 'Web' })
    expect(link).toMatch(/^stratalm:\/\/new\?file=Web%2FNew%20name&clipped=[^&]+&clipboard&content=---.*%23%20New%3A%20name.*&silent=true&vault=V$/)
  })
  it('a failed clipboard write leaves &clipboard out', async () => {
    const { d } = deps(false)
    expect(await clip(d, settings, { kind: 'article' })).toMatch(new RegExp(`^stratalm://new\\?file=Clippings%2FTide%20Pools${CLIPPED}&content=---`))
  })
  it('too long without a clipboard: refused, nothing opened', async () => {
    const { d, calls } = deps(false, 'x'.repeat(40_000))
    await expect(clip(d, settings, { kind: 'article' })).rejects.toThrow(TOO_LONG)
    expect(calls.opened).toEqual([])
  })
  it('a line break or tab in the title is a space in the file name too', async () => {
    const { d } = deps(true, page.markdown, 'a\nb\tc')
    expect(await clip(d, settings, { kind: 'article' })).toContain('file=Clippings%2Fa%20b%20c&')
  })
  it('a lone surrogate in the folder becomes U+FFFD instead of crashing', async () => {
    const { d } = deps(true)
    const link = await clip(d, settings, { kind: 'article', folder: 'W\uD800' })
    expect(link).toContain(`file=W${encodeURIComponent('\uFFFD')}%2FTide%20Pools&`)
  })
  it('a lone surrogate in the title or body becomes U+FFFD instead of crashing', async () => {
    const { d, calls } = deps(true, 'a\uD800b', 'T\uDC00')
    const link = await clip(d, settings, { kind: 'article' })
    expect(calls.copied[0]).toContain('# T\uFFFD\n\na\uFFFDb\n')
    expect(link).toContain(`file=Clippings%2FT${encodeURIComponent('\uFFFD')}&`)
  })
  it('a local file is refused with a message, nothing copied or opened', async () => {
    const { d, calls } = deps(true)
    d.extract = async () => ({ ...page, url: 'file:///home/a/notes.html' })
    await expect(clip(d, settings, { kind: 'article' })).rejects.toThrow('StrataLM cannot clip local files')
    expect(calls.copied).toEqual([])
    expect(calls.opened).toEqual([])
  })
  it.each(['about:srcdoc', 'about:blank', 'data:text/html,<p>x</p>', 'blob:http://a.example/1', 'chrome-extension://x/p.html'])(
    'a page that is not http(s) (%s) is refused, nothing copied or opened',
    async (url) => {
      const { d, calls } = deps(true)
      d.extract = async () => ({ ...page, url })
      await expect(clip(d, settings, { kind: 'selection' })).rejects.toThrow('StrataLM can only clip web pages')
      expect(calls.copied).toEqual([])
      expect(calls.opened).toEqual([])
    },
  )
})
