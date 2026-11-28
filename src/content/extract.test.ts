import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { absolutize, extract, probe } from './extract'

const URL_ = 'http://127.0.0.1:4178/tide-pools.html#when'
// jsdom's global URL is not one node:fs accepts; read by path
const html = readFileSync(join(import.meta.dirname, '../../tests/e2e/page.html'), 'utf8')

function load(): void {
  document.documentElement.innerHTML = new DOMParser().parseFromString(html, 'text/html').documentElement.innerHTML
  document.getSelection()?.removeAllRanges()
}
function select(id: string): void {
  const range = document.createRange()
  range.selectNodeContents(document.getElementById(id)!)
  document.getSelection()!.addRange(range)
}

describe('extract', () => {
  beforeEach(load)

  it('an article: defuddle metadata and Markdown with absolute links and images', () => {
    const page = extract(document, URL_, 'article')
    expect(page).toMatchObject({ title: 'Tide Pools', url: URL_, author: 'Ada Lovelace', published: '2026-11-20T09:30:00Z' })
    expect(page.markdown).toContain('Tide pools hold [small creatures](http://127.0.0.1:4178/creatures.html) between the tides.')
    expect(page.markdown).toContain('![An anemone](http://127.0.0.1:4178/images/anemone.png)')
    expect(page.markdown).toContain('## When to visit')
    expect(page.markdown).not.toContain('Home')
  })

  it('a selection: only the selected HTML, links made absolute, the page metadata kept', () => {
    select('sel')
    const page = extract(document, URL_, 'selection')
    expect(page.markdown).toBe('Never turn your back on the [sea](http://127.0.0.1:4178/sea.html).')
    expect(page.author).toBe('Ada Lovelace')
  })

  it('probe: the defuddle title and whether something is selected', () => {
    expect(probe(document, URL_)).toEqual({ title: 'Tide Pools', hasSelection: false })
    select('sel')
    expect(probe(document, URL_).hasSelection).toBe(true)
  })

  it('absolutize: href and src against the page URL; mailto and data stay', () => {
    const box = document.createElement('div')
    box.innerHTML = '<a href="../x">x</a><a href="mailto:a@b.c">m</a><img src="data:image/png;base64,AA=="><img src="//cdn.example/i.png">'
    absolutize(box, 'https://a.example/d/e/f.html')
    expect([...box.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['https://a.example/d/x', 'mailto:a@b.c'])
    expect([...box.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['data:image/png;base64,AA==', 'https://cdn.example/i.png'])
  })
})
