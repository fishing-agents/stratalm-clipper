import { buildLink, clipFile } from './link'
import type { Extracted } from './messages'
import { buildNote, cleanTitle, rfc3339, type ClipKind } from './note'
import type { Settings } from '../settings'

export interface ClipDeps {
  extract(kind: ClipKind): Promise<Extracted>
  copy(text: string): Promise<boolean>
  open(link: string): Promise<void>
  now(): Date
}

export interface ClipRequest {
  kind: ClipKind
  title?: string
  folder?: string
}

// A lone surrogate makes encodeURIComponent throw: a malformed page gets U+FFFD instead.
const wellFormed = (text: string): string => text.replace(/\p{Cs}/gu, '\uFFFD')

// obsidian-clipper's saveToObsidian + tryClipboardWrite (src/utils/obsidian-note-creator.ts), adapted.
export async function clip(deps: ClipDeps, settings: Settings, request: ClipRequest): Promise<string> {
  const page = await deps.extract(request.kind)
  const { protocol } = new URL(page.url)
  if (protocol === 'file:') throw new Error('StrataLM cannot clip local files')
  // refs must be one http(s) URL (CLIP-FORMAT §2): an about:srcdoc frame, a data: or blob: page cannot be a clip.
  if (protocol !== 'http:' && protocol !== 'https:') throw new Error('StrataLM can only clip web pages')
  const title = wellFormed(request.title?.trim() || page.title)
  const clipped = deps.now()
  const note = buildNote({
    title,
    url: page.url,
    markdown: wellFormed(page.markdown),
    clip: request.kind,
    author: wellFormed(page.author),
    published: page.published,
    clipped,
  })
  const file = clipFile(wellFormed(request.folder ?? settings.folder), cleanTitle(title))
  const copied = await deps.copy(note)
  const link = buildLink({ file, clipped: rfc3339(clipped), note, clipboard: copied, silent: !settings.openApp, vault: settings.vault })
  await deps.open(link)
  return link
}
