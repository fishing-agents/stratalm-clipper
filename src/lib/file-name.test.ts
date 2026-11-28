import { describe, expect, it } from 'vitest'
import { sanitizeFileName } from './file-name'

describe('sanitizeFileName (obsidian-clipper rule)', () => {
  it('drops link characters on every platform', () => {
    for (const p of ['windows', 'mac', 'other'] as const) expect(sanitizeFileName('#tag [x] a|b ^c', p)).toBe('tag x ab c')
  })
  it('linux and others: drops <>:"/\\|?* and control characters, a leading dot becomes _', () => {
    expect(sanitizeFileName('a/b:c<d>"e"?*\u0001', 'other')).toBe('abcde')
    expect(sanitizeFileName('.hidden', 'other')).toBe('_hidden')
  })
  it('mac: drops / and :, keeps the rest', () => {
    expect(sanitizeFileName('a:b/c?', 'mac')).toBe('abc?')
  })
  it('windows: reserved names get _, trailing dots and spaces go', () => {
    expect(sanitizeFileName('CON', 'windows')).toBe('_CON')
    expect(sanitizeFileName('report. . ', 'windows')).toBe('report')
  })
  it('keeps Chinese, trims, cuts at 245 characters, and is never empty', () => {
    expect(sanitizeFileName('  显存超分配与调度  ', 'other')).toBe('显存超分配与调度')
    expect(sanitizeFileName('x'.repeat(300), 'other')).toHaveLength(245)
    expect(sanitizeFileName(' [] ', 'other')).toBe('Untitled')
    expect(sanitizeFileName('...', 'windows')).toBe('Untitled')
  })
})
