export const CLIP_FORMAT = 1

export type ClipKind = 'article' | 'selection'

export interface NoteInput {
  title: string
  url: string
  markdown: string
  clip: ClipKind
  author?: string
  published?: string
  clipped: Date
}

const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

export function pageRef(url: string): string {
  const u = new URL(url)
  u.hash = ''
  return u.href
}

export function rfc3339(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z')
}

export function normalizePublished(value: string | undefined): string | undefined {
  const text = value?.trim()
  if (!text) return undefined
  if (RFC3339.test(text)) return text
  const time = Date.parse(text)
  return Number.isNaN(time) ? undefined : rfc3339(new Date(time))
}

export function cleanTitle(title: string): string {
  return title.replace(/\s+/g, ' ').trim() || 'Untitled'
}

const quote = (value: string): string => JSON.stringify(value)

export function buildNote(input: NoteInput): string {
  const title = cleanTitle(input.title)
  const lines = ['---', `title: ${quote(title)}`, 'kind: text', 'source: url', `refs: [${quote(pageRef(input.url))}]`]
  const author = input.author?.replace(/\s+/g, ' ').trim()
  if (author) lines.push(`author: ${quote(author)}`)
  const published = normalizePublished(input.published)
  if (published) lines.push(`published: ${quote(published)}`)
  lines.push(`clipped: ${quote(rfc3339(input.clipped))}`, `clip: ${input.clip}`, `clip-format: ${CLIP_FORMAT}`, '---', '', `# ${title}`)
  const head = lines.join('\n')
  const body = input.markdown.trim()
  return body ? `${head}\n\n${body}\n` : `${head}\n`
}
