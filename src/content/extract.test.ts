import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { absolutize, extract, fenceBarePre, probe } from './extract'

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
function open(body: string, head = ''): void {
  document.documentElement.innerHTML = `<head>${head}</head><body>${body}</body>`
  document.getSelection()?.removeAllRanges()
}
function selectFrom(first: Node, last: Node = first): void {
  const range = document.createRange()
  if (first === last) range.selectNodeContents(first)
  else {
    range.setStartBefore(first)
    range.setEndAfter(last)
  }
  document.getSelection()!.addRange(range)
}
const $ = (selector: string): Element => document.querySelector(selector)!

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

  it('probe: a blank selection is no selection', () => {
    open('<p id="p">a</p><p id="q">   </p>')
    selectFrom($('#q'))
    expect(probe(document, URL_).hasSelection).toBe(false)
  })

  it('absolutize: href and src against the page URL; mailto and data stay', () => {
    const box = document.createElement('div')
    box.innerHTML = '<a href="../x">x</a><a href="mailto:a@b.c">m</a><img src="data:image/png;base64,AA=="><img src="//cdn.example/i.png">'
    absolutize(box, 'https://a.example/d/e/f.html')
    expect([...box.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['https://a.example/d/x', 'mailto:a@b.c'])
    expect([...box.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['data:image/png;base64,AA==', 'https://cdn.example/i.png'])
  })

  it('absolutize: an empty URL stays empty', () => {
    const box = document.createElement('div')
    box.innerHTML = '<a href="">a</a><img src=""><iframe src=""></iframe><video poster=""></video>'
    absolutize(box, 'https://a.example/d/e/f.html')
    expect([...box.querySelectorAll('a, img, iframe')].map((e) => e.getAttribute(e.localName === 'a' ? 'href' : 'src'))).toEqual(['', '', ''])
    expect(box.querySelector('video')!.getAttribute('poster')).toBe('')
  })

  it('absolutize: every srcset candidate, source and poster', () => {
    const box = document.createElement('div')
    box.innerHTML =
      '<picture><source srcset="/_next/image?url=%2Fa.png&amp;w=640 640w, /_next/image?url=%2Fa.png&amp;w=1080 1080w" src="v.webm"></picture>' +
      '<img srcset="images/s.png 400w,images/b.png 800w"><img srcset="c/x,1.png 1x, c/y.png 2x"><img srcset="one.png, two.png">' +
      '<video poster="p.jpg" src="v.mp4"><track src="t.vtt"></video><audio src="a.mp3"></audio><iframe src="f.html"></iframe>'
    absolutize(box, 'https://a.example/d/e/f.html')
    const source = box.querySelector('source')!
    expect(source.getAttribute('srcset')).toBe(
      'https://a.example/_next/image?url=%2Fa.png&w=640 640w, https://a.example/_next/image?url=%2Fa.png&w=1080 1080w',
    )
    expect(source.getAttribute('src')).toBe('https://a.example/d/e/v.webm')
    expect([...box.querySelectorAll('img')].map((i) => i.getAttribute('srcset'))).toEqual([
      'https://a.example/d/e/images/s.png 400w, https://a.example/d/e/images/b.png 800w',
      'https://a.example/d/e/c/x,1.png 1x, https://a.example/d/e/c/y.png 2x',
      'https://a.example/d/e/one.png, https://a.example/d/e/two.png',
    ])
    expect(box.querySelector('video')!.getAttribute('poster')).toBe('https://a.example/d/e/p.jpg')
    expect(['video', 'track', 'audio', 'iframe'].map((tag) => box.querySelector(tag)!.getAttribute('src'))).toEqual([
      'https://a.example/d/e/v.mp4',
      'https://a.example/d/e/t.vtt',
      'https://a.example/d/e/a.mp3',
      'https://a.example/d/e/f.html',
    ])
  })
})

describe('extract a selection', () => {
  it('a relative srcset comes out absolute, as in an article', () => {
    open('<p id="p">A <img alt="pic" src="/_next/image?url=%2Fa.png&amp;w=640" srcset="/_next/image?url=%2Fa.png&amp;w=640 640w, /_next/image?url=%2Fa.png&amp;w=1080 1080w"> here</p>')
    selectFrom($('#p'))
    expect(extract(document, URL_, 'selection').markdown).toBe('A ![pic](http://127.0.0.1:4178/_next/image?url=%2Fa.png&w=1080) here')
  })

  it('a page with <base href> resolves against the base', () => {
    open('<p id="p">See <a href="page2.html">two</a> <img alt="i" src="i.png"></p>', '<base href="https://cdn.example/assets/">')
    selectFrom($('#p'))
    expect(extract(document, URL_, 'selection').markdown).toBe(
      'See [two](https://cdn.example/assets/page2.html) ![i](https://cdn.example/assets/i.png)',
    )
  })

  it('an unparsable <base href> falls back to the page URL', () => {
    open('<p id="p">See <a href="page2.html">two</a></p>', '<base href="http://[bad/">')
    selectFrom($('#p'))
    expect(extract(document, URL_, 'selection').markdown).toBe('See [two](http://127.0.0.1:4178/page2.html)')
  })

  it('inside a <pre>: a fenced block with its line breaks, indentation and language', () => {
    open('<p>Code:</p><pre><code class="language-py">def a():\n    return 1\n</code></pre>')
    selectFrom($('code'))
    expect(extract(document, URL_, 'selection').markdown).toBe('```py\ndef a():\n    return 1\n```')
  })

  it('inside a bare <pre>: a fenced block too', () => {
    open('<p>Code:</p><pre id="pre">plain\n   pre\n\ttab</pre>')
    selectFrom($('#pre'))
    expect(extract(document, URL_, 'selection').markdown).toBe('```\nplain\n   pre\n\ttab\n```')
  })

  it('a bare <pre> keeps its <br> lines', () => {
    open('<pre id="pre">one<br>  two<br>three</pre>')
    selectFrom($('#pre'))
    expect(extract(document, URL_, 'selection').markdown).toBe('```\none\n  two\nthree\n```')
  })

  it('fenceBarePre: a <pre> with a great many children', () => {
    const box = document.createElement('div')
    const pre = box.appendChild(document.createElement('pre'))
    for (let i = 0; i < 150_000; i++) pre.append(document.createElement('span'))
    fenceBarePre(box)
    expect(pre.childNodes).toHaveLength(1)
    expect(pre.firstElementChild!.localName).toBe('code')
    expect(pre.firstElementChild!.childNodes).toHaveLength(150_000)
  })

  it('inside a Rouge line-numbered block: a fenced block with its lines', () => {
    open(
      '<figure class="highlight"><pre><code class="language-python" data-lang="python"><table class="rouge-table"><tbody><tr>' +
        '<td class="gutter gl"><pre class="lineno">1\n2\n</pre></td><td class="code"><pre id="code">def a():\n    return 1\n</pre></td>' +
        '</tr></tbody></table></code></pre></figure>',
    )
    selectFrom($('#code'))
    expect(extract(document, URL_, 'selection').markdown).toBe('```python\ndef a():\n    return 1\n```')
  })

  it('two table rows stay a table', () => {
    open('<table><tbody><tr id="r1"><td>a1</td><td>a2</td></tr><tr id="r2"><td>b1</td><td>b2</td></tr><tr><td>c1</td><td>c2</td></tr></tbody></table>')
    selectFrom($('#r1'), $('#r2'))
    const markdown = extract(document, URL_, 'selection').markdown
    expect(markdown).toMatch(/\| a1 \| a2 \|/)
    expect(markdown).toMatch(/\| b1 \| b2 \|/)
    expect(markdown).not.toContain('c1')
  })

  it('items of an <ol> stay numbered', () => {
    open('<ol><li>one</li><li id="two">two</li><li id="three">three</li></ol>')
    selectFrom($('#two'), $('#three'))
    expect(extract(document, URL_, 'selection').markdown).toMatch(/^1\. +two\n2\. +three$/)
  })

  it('inside one list item or quote, no markers', () => {
    open('<ol><li>x<ol><li>y<ol><li id="deep">A sentence deep in a thread.</li></ol></li></ol></li></ol><blockquote><p id="q">Some words</p></blockquote>')
    selectFrom($('#deep'))
    expect(extract(document, URL_, 'selection').markdown).toBe('A sentence deep in a thread.')
    document.getSelection()!.removeAllRanges()
    selectFrom($('#q'))
    expect(extract(document, URL_, 'selection').markdown).toBe('Some words')
  })

  it('a word of a quote whose text is its direct child: no marker', () => {
    open('<blockquote id="q">Some words here</blockquote>')
    const range = document.createRange()
    range.setStart($('#q').firstChild!, 5)
    range.setEnd($('#q').firstChild!, 10)
    document.getSelection()!.addRange(range)
    expect(extract(document, URL_, 'selection').markdown).toBe('words')
  })

  it('two items of an inner list: only that list', () => {
    open('<ol><li>x<ul><li id="a">alpha</li><li id="b">beta</li></ul></li></ol>')
    selectFrom($('#a'), $('#b'))
    expect(extract(document, URL_, 'selection').markdown).toMatch(/^- +alpha\n- +beta$/)
  })

  it('two paragraphs of a quote stay a quote', () => {
    open('<blockquote><p id="a">one</p><p id="b">two</p></blockquote>')
    selectFrom($('#a'), $('#b'))
    expect(extract(document, URL_, 'selection').markdown).toBe('> one\n> \n> two')
  })

  it('an image alone is something to clip', () => {
    open('<p id="p"><img alt="pic" src="a.png"></p>')
    selectFrom($('#p'))
    expect(extract(document, URL_, 'selection').markdown).toBe('![pic](http://127.0.0.1:4178/a.png)')
  })

  it('leaves the page and the selection as they were', () => {
    load()
    select('sel')
    const before = document.documentElement.outerHTML
    extract(document, URL_, 'selection')
    extract(document, URL_, 'article')
    expect(document.documentElement.outerHTML).toBe(before)
    expect(document.getSelection()!.toString()).toBe('Never turn your back on the sea.')
  })
})

describe('nothing to clip', () => {
  it('a selection clip without a selection', () => {
    load()
    expect(() => extract(document, URL_, 'selection')).toThrow('Nothing to clip on this page')
  })

  it('a blank selection', () => {
    open('<p id="p">a</p><p id="q">   </p>')
    selectFrom($('#q'))
    expect(() => extract(document, URL_, 'selection')).toThrow('Nothing to clip on this page')
  })

  it('an empty page', () => {
    open('<div id="root"></div>')
    expect(() => extract(document, URL_, 'article')).toThrow('Nothing to clip on this page')
  })
})
