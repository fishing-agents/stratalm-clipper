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
})

describe('helpers', () => {
  it('pageRef removes the fragment and keeps the query', () => {
    expect(pageRef('https://a.example/p?x=1#sec')).toBe('https://a.example/p?x=1')
    expect(pageRef('https://a.example/p#')).toBe('https://a.example/p')
  })
  it('normalizePublished keeps RFC 3339, converts other dates to UTC, drops the rest', () => {
    expect(normalizePublished('2026-11-01T08:00:00+08:00')).toBe('2026-11-01T08:00:00+08:00')
    expect(normalizePublished('2026-11-20')).toBe('2026-11-20T00:00:00Z')
    expect(normalizePublished('yesterday')).toBeUndefined()
    expect(normalizePublished(undefined)).toBeUndefined()
  })
  it('cleanTitle folds white space and is never empty', () => {
    expect(cleanTitle(' a\n  b ')).toBe('a b')
    expect(cleanTitle(' ')).toBe('Untitled')
  })
})
