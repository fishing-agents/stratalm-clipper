import { describe, expect, it } from 'vitest'
import { buildLink, ClipTooLongError, clipFile, LINK_LIMIT, TOO_LONG } from './link'

const input = { file: 'Clippings/T', note: 'N', clipboard: true, silent: false, vault: '' }

describe('buildLink', () => {
  it('clipboard and a short note: content is the whole note', () => {
    expect(buildLink(input)).toBe('stratalm://new?file=Clippings%2FT&clipboard&content=N')
  })
  it('no clipboard: &clipboard is left out', () => {
    expect(buildLink({ ...input, clipboard: false })).toBe('stratalm://new?file=Clippings%2FT&content=N')
  })
  it('silent and vault come last, in that order, encoded', () => {
    expect(buildLink({ ...input, silent: true, vault: ' My Vault ' })).toBe(
      'stratalm://new?file=Clippings%2FT&clipboard&content=N&silent=true&vault=My%20Vault',
    )
  })
  it('the link must stay under 30,000 characters, else content is the message', () => {
    const empty = buildLink({ ...input, note: '' }).length
    const fits = 'a'.repeat(LINK_LIMIT - 1 - empty)
    expect(buildLink({ ...input, note: fits })).toHaveLength(LINK_LIMIT - 1)
    expect(buildLink({ ...input, note: fits + 'a' })).toBe(
      `stratalm://new?file=Clippings%2FT&clipboard&content=${encodeURIComponent(TOO_LONG)}`,
    )
  })
  it('without the clipboard a note too long for the link is refused', () => {
    expect(() => buildLink({ ...input, clipboard: false, note: 'a'.repeat(LINK_LIMIT) })).toThrow(ClipTooLongError)
    expect(() => buildLink({ ...input, clipboard: false, note: 'a'.repeat(LINK_LIMIT) })).toThrow(TOO_LONG)
  })
})

describe('clipFile', () => {
  it('joins the cleaned folder parts and the cleaned title', () => {
    expect(clipFile('Clippings', 'A: b?', 'other')).toBe('Clippings/A b')
    expect(clipFile(' /Web/ ../ News/', '显存', 'other')).toBe('Web/_./News/显存')
    expect(clipFile('', 'T', 'other')).toBe('T')
  })
})
