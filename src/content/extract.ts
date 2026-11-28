import Defuddle, { createMarkdownContent } from 'defuddle/full'
import type { Extracted, Probe } from '../lib/messages'
import type { ClipKind } from '../lib/note'

function resolve(value: string, base: string): string {
  try {
    return new URL(value, base).href
  } catch {
    return value // an unparsable URL stays as written
  }
}

// As the HTML srcset parser: a URL runs to the next space (it may hold commas but not end with one), its descriptors to
// the next comma.
function resolveSrcset(srcset: string, base: string): string {
  const candidates = []
  for (const [, url, descriptors] of srcset.matchAll(/[\s,]*([^\s,](?:\S*[^\s,])?)(?:,|\s+([^,]*),?|$)/g)) {
    candidates.push([resolve(url!, base), descriptors?.trim()].filter(Boolean).join(' '))
  }
  return candidates.join(', ')
}

const URL_ATTRIBUTES = [
  ['a[href]', 'href'],
  ['img[src]', 'src'],
  ['source[src]', 'src'],
  ['video[poster]', 'poster'],
] as const

export function absolutize(root: ParentNode, base: string): void {
  for (const [selector, attribute] of URL_ATTRIBUTES) {
    for (const element of root.querySelectorAll(selector)) element.setAttribute(attribute, resolve(element.getAttribute(attribute)!, base))
  }
  for (const element of root.querySelectorAll('img[srcset], source[srcset]')) {
    element.setAttribute('srcset', resolveSrcset(element.getAttribute('srcset')!, base))
  }
}

// Elements whose structure the Markdown needs: code, tables, numbered lists, quotes.
const CONTEXT = new Set(['pre', 'code', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'ol', 'ul', 'blockquote'])

// Adapted from obsidian-clipper src/utils/highlighter.ts (serializeRangePreservingAncestors): cloneContents() leaves
// out the elements the range sits in, so a selection inside a <pre> would lose its line breaks. Wrap the clone in
// shallow copies of its ancestors, up to the outermost CONTEXT one.
function cloneWithContext(range: Range): Node {
  const ancestors: Element[] = []
  for (let node: Node | null = range.commonAncestorContainer; node; node = node.parentNode) {
    if (node.nodeType === Node.ELEMENT_NODE) ancestors.push(node as Element)
  }
  const outermost = ancestors.findLastIndex((element) => CONTEXT.has(element.localName))
  let wrapped: Node = range.cloneContents()
  for (const ancestor of ancestors.slice(0, outermost + 1)) {
    const clone = ancestor.cloneNode(false)
    clone.appendChild(wrapped)
    wrapped = clone
  }
  return wrapped
}

export function selectionHtml(doc: Document): string {
  const selection = doc.getSelection()
  if (!selection || selection.isCollapsed) return ''
  // An inert template: no image of the selection loads and no inline handler runs.
  const box = doc.createElement('template')
  for (let i = 0; i < selection.rangeCount; i++) box.content.append(cloneWithContext(selection.getRangeAt(i)))
  return box.innerHTML
}

export function probe(doc: Document, url: string): Probe {
  const selection = doc.getSelection()
  return {
    title: new Defuddle(doc, { url }).parse().title || doc.title,
    hasSelection: !!selection && !selection.isCollapsed && selection.toString().trim() !== '',
  }
}

export function extract(doc: Document, url: string, kind: ClipKind): Extracted {
  const selected = kind === 'selection' ? selectionHtml(doc) : ''
  const page = new Defuddle(doc, { url }).parse()
  // An inert template, as above; URLs resolve against the page's <base href> when it has one, as the browser does.
  const box = doc.createElement('template')
  box.innerHTML = kind === 'selection' ? selected : page.content
  absolutize(box.content, resolve(doc.querySelector('base[href]')?.getAttribute('href') ?? url, url))
  const markdown = createMarkdownContent(box.innerHTML, url).trim()
  if (markdown === '') throw new Error('Nothing to clip on this page')
  return { title: page.title || doc.title, url, author: page.author, published: page.published, markdown }
}
