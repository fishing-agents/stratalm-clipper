import { parse } from 'yaml'
import { describe, expect, it } from 'vitest'
import { buildNote, cleanTitle, normalizePublished, pageRef } from './note'

const base = { title: 'T', url: 'https://a.example/p', markdown: 'Body.', clip: 'article' as const, clipped: new Date('2026-11-28T10:15:00.123Z') }

describe('buildNote', () => {
  it('writes the keys in contract order, then a blank line, # title, a blank line, the body and one newline', () => {
    expect(buildNote({ ...base, author: 'A', published: '2026-11-20T09:00:00Z' })).toBe(
      '---\ntitle: "T"\nkind: text\nsource: url\nrefs: ["https://a.example/p"]\nauthor: "A"\npublished: "2026-11-20T09:00:00Z"\n' +
        'clipped: "2026-11-28T10:15:00Z"\nclip: article\nclip-format: 1\n---\n\n# T\n\nBody.\n',
    )
  })
  it('leaves out an unknown author or date and writes clip: selection', () => {
    const note = buildNote({ ...base, clip: 'selection', author: '  ', published: 'not a date' })
    expect(note).not.toMatch(/^author:|^published:/m)
    expect(note).toContain('\nclip: selection\n')
  })
  it('quotes titles so YAML reads them back', () => {
    expect(buildNote({ ...base, title: 'A "quoted": #tag \\ path' })).toContain('title: "A \\"quoted\\": #tag \\\\ path"\n')
  })
  it('an empty body ends after the title line', () => {
    expect(buildNote({ ...base, markdown: ' \n' }).endsWith('---\n\n# T\n')).toBe(true)
  })
  it('keeps the first line of the body indented, dropping only leading blank lines and trailing white space', () => {
    expect(buildNote({ ...base, markdown: '\n  \n    code()\n\ntext  \n\n' }).endsWith('# T\n\n    code()\n\ntext\n')).toBe(true)
  })
  it('turns CRLF in the body into LF', () => {
    expect(buildNote({ ...base, markdown: 'a\r\nb\r\n' }).endsWith('# T\n\na\nb\n')).toBe(true)
  })
  it.each(['a "q": b', 'a\n---\n"b": c', '--- x', 'line\r\nbreak: #x'])('hostile title and author %j survive a YAML parse', (value) => {
    const data = parse(buildNote({ ...base, title: value, author: value }).split('\n---\n')[0]!.slice(4))
    const folded = value.replace(/\s+/g, ' ').trim()
    expect(data.title).toBe(folded)
    expect(data.author).toBe(folded)
    expect(data.clip).toBe('article')
    expect(data['clip-format']).toBe(1)
  })
})

describe('helpers', () => {
  it('pageRef removes the fragment and the user name and password, and keeps the query', () => {
    expect(pageRef('https://a.example/p?x=1#sec')).toBe('https://a.example/p?x=1')
    expect(pageRef('https://a.example/p#')).toBe('https://a.example/p')
    expect(pageRef('https://user:pw@a.example/p?x=1#sec')).toBe('https://a.example/p?x=1')
  })
  it('normalizePublished keeps an RFC 3339 date-time or date as written and drops the rest', () => {
    expect(normalizePublished('2026-11-01T08:00:00+08:00')).toBe('2026-11-01T08:00:00+08:00')
    expect(normalizePublished(' 2026-11-20T09:00:00.5Z ')).toBe('2026-11-20T09:00:00.5Z')
    expect(normalizePublished('2026-11-20')).toBe('2026-11-20')
    expect(normalizePublished('2026-13-45')).toBeUndefined()
    expect(normalizePublished('2026-02-30')).toBeUndefined()
    expect(normalizePublished('2026-04-31')).toBeUndefined()
    expect(normalizePublished('2026-11-20T24:00:00Z')).toBeUndefined()
    expect(normalizePublished('2026-11-20T09:60:00+08:00')).toBeUndefined()
    expect(normalizePublished('2028-02-29T23:59:59-05:00')).toBe('2028-02-29T23:59:59-05:00')
    expect(normalizePublished('Chapter 3')).toBeUndefined()
    expect(normalizePublished('November 20, 2026')).toBeUndefined()
    expect(normalizePublished('yesterday')).toBeUndefined()
    expect(normalizePublished(undefined)).toBeUndefined()
  })
  it('cleanTitle folds white space and is never empty', () => {
    expect(cleanTitle(' a\n  b ')).toBe('a b')
    expect(cleanTitle(' ')).toBe('Untitled')
  })
})
