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
  ['img[src], source[src], video[src], audio[src], track[src], iframe[src]', 'src'],
  ['video[poster]', 'poster'],
] as const

// An empty URL is left as written: an empty href already means the page itself, and an empty src is no resource at all
// (an iframe's about:blank), not the page.
export function absolutize(root: ParentNode, base: string): void {
  for (const [selector, attribute] of URL_ATTRIBUTES) {
    for (const element of root.querySelectorAll(selector)) {
      const value = element.getAttribute(attribute)!
      if (value) element.setAttribute(attribute, resolve(value, base))
    }
  }
  for (const element of root.querySelectorAll('img[srcset], source[srcset]')) {
    element.setAttribute('srcset', resolveSrcset(element.getAttribute('srcset')!, base))
  }
}

// Adapted from obsidian-clipper src/utils/highlighter.ts (serializeRangePreservingAncestors): cloneContents() leaves
// out the elements the range sits in, so a selection inside a <pre> would lose its line breaks. Wrap the clone in
// shallow copies of its ancestors, up to the farthest one the Markdown needs: the outermost <pre> (a line-numbered
// block nests one inside another) and the nearest <code> always, a table when the range spans its rows, a list or quote
// only when the range spans its items or paragraphs.
function cloneWithContext(range: Range): Node {
  const ancestors: Element[] = []
  for (let node: Node | null = range.commonAncestorContainer; node; node = node.parentNode) {
    if (node.nodeType === Node.ELEMENT_NODE) ancestors.push(node as Element)
  }
  const container = range.commonAncestorContainer
  // a range inside one text node spans no items, whatever element holds the text
  const common = container.nodeType === Node.ELEMENT_NODE ? (container as Element).localName : ''
  const outermost = Math.max(
    ancestors.findLastIndex((element) => element.localName === 'pre'),
    ancestors.findIndex((element) => element.localName === 'code'),
    ['table', 'thead', 'tbody', 'tfoot', 'tr'].includes(common) ? ancestors.findIndex((element) => element.localName === 'table') : -1,
    ['ol', 'ul', 'blockquote'].includes(common) ? 0 : -1,
  )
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

// The converter fences only a <pre> holding a <code>; Pygments and Sphinx write a bare <pre>. Its <br> lines become line
// breaks, which a <code> keeps; one child at a time, as a huge listing has too many children to spread.
export function fenceBarePre(root: ParentNode): void {
  for (const pre of root.querySelectorAll('pre')) {
    if (pre.querySelector('code')) continue
    for (const br of pre.querySelectorAll('br')) br.replaceWith('\n')
    const code = pre.ownerDocument.createElement('code')
    while (pre.firstChild) code.append(pre.firstChild)
    pre.append(code)
  }
}

export function extract(doc: Document, url: string, kind: ClipKind): Extracted {
  const selected = kind === 'selection' ? selectionHtml(doc) : ''
  const page = new Defuddle(doc, { url }).parse()
  // An inert template, as above; URLs resolve against the page's <base href> when it has one, as the browser does, and
  // against the page URL when it cannot be parsed, as defuddle does.
  const box = doc.createElement('template')
  box.innerHTML = kind === 'selection' ? selected : page.content
  const baseHref = doc.querySelector('base[href]')?.getAttribute('href')
  let base = url
  try {
    if (baseHref) base = new URL(baseHref, url).href
  } catch {
    // an unparsable base: the page URL
  }
  absolutize(box.content, base)
  fenceBarePre(box.content)
  const markdown = createMarkdownContent(box.innerHTML, url).trim()
  if (markdown === '') throw new Error('Nothing to clip on this page')
  return { title: page.title || doc.title, url, author: page.author, published: page.published, markdown }
}
