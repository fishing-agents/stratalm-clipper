import Defuddle, { createMarkdownContent } from 'defuddle/full'
import type { Extracted, Probe } from '../lib/messages'
import type { ClipKind } from '../lib/note'

export function absolutize(root: ParentNode, base: string): void {
  for (const [selector, attribute] of [['a[href]', 'href'], ['img[src]', 'src']] as const) {
    for (const element of root.querySelectorAll(selector)) {
      const value = element.getAttribute(attribute)!
      try {
        element.setAttribute(attribute, new URL(value, base).href)
      } catch {
        // an unparsable URL stays as written
      }
    }
  }
}

export function selectionHtml(doc: Document): string {
  const selection = doc.getSelection()
  if (!selection || selection.isCollapsed || selection.toString().trim() === '') return ''
  const box = doc.createElement('div')
  for (let i = 0; i < selection.rangeCount; i++) box.append(selection.getRangeAt(i).cloneContents())
  return box.innerHTML
}

export function probe(doc: Document, url: string): Probe {
  return { title: new Defuddle(doc, { url }).parse().title || doc.title, hasSelection: selectionHtml(doc) !== '' }
}

export function extract(doc: Document, url: string, kind: ClipKind): Extracted {
  const selected = kind === 'selection' ? selectionHtml(doc) : ''
  const page = new Defuddle(doc, { url }).parse()
  const box = doc.createElement('div')
  box.innerHTML = kind === 'selection' ? selected : page.content
  absolutize(box, url)
  return {
    title: page.title || doc.title,
    url,
    author: page.author,
    published: page.published,
    markdown: createMarkdownContent(box.innerHTML, url).trim(),
  }
}
