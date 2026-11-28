import { describe, expect, it } from 'vitest'
import { buildLink, ClipTooLongError, clipFile, LINK_LIMIT, TOO_LONG } from './link'

const input = { file: 'Clippings/T', clipped: '2026-11-28T10:15:00Z', note: 'N', clipboard: true, silent: false, vault: '' }
const head = 'stratalm://new?file=Clippings%2FT&clipped=2026-11-28T10%3A15%3A00Z'

describe('buildLink', () => {
  it('clipboard and a short note: clipped follows file, content is the whole note', () => {
    expect(buildLink(input)).toBe(`${head}&clipboard&content=N`)
  })
  it('no clipboard: &clipboard is left out', () => {
    expect(buildLink({ ...input, clipboard: false })).toBe(`${head}&content=N`)
  })
  it('silent and vault come last, in that order, encoded', () => {
    expect(buildLink({ ...input, silent: true, vault: ' My Vault ' })).toBe(
      `${head}&clipboard&content=N&silent=true&vault=My%20Vault`,
    )
  })
  it('the link must stay under 30,000 characters, else content is the message', () => {
    const empty = buildLink({ ...input, note: '' }).length
    const fits = 'a'.repeat(LINK_LIMIT - 1 - empty)
    expect(buildLink({ ...input, note: fits })).toHaveLength(LINK_LIMIT - 1)
    expect(buildLink({ ...input, note: fits + 'a' })).toBe(
      `${head}&clipboard&content=${encodeURIComponent(TOO_LONG)}`,
    )
  })
  it('without the clipboard a note too long for the link is refused', () => {
    expect(() => buildLink({ ...input, clipboard: false, note: 'a'.repeat(LINK_LIMIT) })).toThrow(ClipTooLongError)
    expect(() => buildLink({ ...input, clipboard: false, note: 'a'.repeat(LINK_LIMIT) })).toThrow(TOO_LONG)
  })
})

describe('clipFile', () => {
  it('joins the cleaned folder parts and the cleaned title', () => {
    expect(clipFile('Clippings', 'A: b?')).toBe('Clippings/A b')
    expect(clipFile(' /Web/ ../ News/', '显存')).toBe('Web/Untitled/News/显存')
    expect(clipFile('', 'T')).toBe('T')
  })
  it('gets past the folders StrataLM refuses', () => {
    expect(clipFile('decks/node_modules', 'T')).toBe('decks_/node_modules_/T')
    expect(clipFile(' . .git/hooks', 'T')).toBe('git/hooks/T')
    expect(clipFile('Web/decks', 'Media')).toBe('Web/decks/Media')
    expect(clipFile('', 'media')).toBe('media')
    expect(clipFile('Web', 'node_modules')).toBe('Web/node_modules')
  })
  it('adds _ to a first folder Prompts in any case or compatibility spelling', () => {
    expect(clipFile('Prompts/a', 'T')).toBe('Prompts_/a/T')
    expect(clipFile('PROMPTS', 'T')).toBe('PROMPTS_/T')
    expect(clipFile('Ｐrompts', 'T')).toBe('Ｐrompts_/T')
    expect(clipFile('Web/prompts', 'T')).toBe('Web/prompts/T')
    expect(clipFile('', 'Prompts')).toBe('Prompts')
  })
  it('adds _ to a folder segment ending in .tmp in any case', () => {
    expect(clipFile('a.tmp/b.TMP/c', 'T')).toBe('a.tmp_/b.TMP_/c/T')
    expect(clipFile('Web', 'x.tmp')).toBe('Web/x.tmp')
  })
  it('compares the first folder in NFKC, without trailing dots and spaces, in any case', () => {
    expect(clipFile('Prompts．', 'T')).toBe('Prompts．_/T')
    expect(clipFile('Decks/x', 'T')).toBe('Decks_/x/T')
    expect(clipFile('ｍｅｄｉａ　', 'T')).toBe('ｍｅｄｉａ_/T')
  })
})
